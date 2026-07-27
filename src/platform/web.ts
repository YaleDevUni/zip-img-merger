import {
  BlobReader,
  BlobWriter,
  ZipReader,
  ZipWriter,
  type Entry,
  type FileEntry,
} from '@zip.js/zip.js'
import type { MergeProgress, MergeResult, ScanResult, ZipFileInfo } from '../types/index'
import type { FolderRef, MergeRequest, PlatformAPI } from './types'
import {
  IMAGE_EXTS,
  compareEntryNames,
  extname,
  isJunkEntry,
  normalizeOutputFileName,
  parseTrailingNumber,
  sequentialName,
  sortZipFiles,
  zipBaseName,
  type SortableZip,
} from '../lib/sort'

const PROGRESS_THROTTLE_MS = 100

/**
 * 브라우저는 실제 경로를 노출하지 않으므로 디렉터리 핸들을 여기 보관하고
 * FolderRef.token으로 되찾는다. 페이지를 새로고침하면 사라진다.
 */
const directoryHandles = new Map<string, FileSystemDirectoryHandle>()
let nextToken = 1

const progressListeners = new Set<(progress: MergeProgress) => void>()

/** 스캔할 때마다 이전 썸네일 object URL을 해제한다 */
let liveThumbnails: string[] = []

function register(handle: FileSystemDirectoryHandle): FolderRef {
  const token = `fsa:${nextToken++}`
  directoryHandles.set(token, handle)
  return { token, label: handle.name }
}

class FolderExpiredError extends Error {}

function resolveHandle(ref: FolderRef): FileSystemDirectoryHandle {
  const handle = directoryHandles.get(ref.token)
  if (!handle) throw new FolderExpiredError(ref.token)
  return handle
}

async function ensureWritable(handle: FileSystemDirectoryHandle): Promise<boolean> {
  if (!handle.requestPermission) return true
  const state = await handle.requestPermission({ mode: 'readwrite' })
  return state === 'granted'
}

function emitProgress(progress: MergeProgress) {
  for (const listener of progressListeners) listener(progress)
}

/** ZIP 타임스탬프가 표현할 수 있는 연도 범위 */
const ZIP_MIN_YEAR = 1980
const ZIP_MAX_YEAR = 2107

function safeDate(date: Date | undefined): Date {
  if (!date || Number.isNaN(date.getTime())) return new Date()
  const year = date.getFullYear()
  return year < ZIP_MIN_YEAR || year > ZIP_MAX_YEAR ? new Date() : date
}

const WRITE_BUFFER_BYTES = 4 * 1024 * 1024

/**
 * FileSystemWritableFileStream은 write() 한 번마다 브라우저 프로세스 경계를
 * 넘는다. zip.js가 내보내는 작은 청크를 그대로 흘리면 그 왕복이 병목이 되므로,
 * 일정 크기로 모아서 넘긴다.
 */
function bufferedWritable(target: FileSystemWritableFileStream): WritableStream<Uint8Array> {
  let pending: Uint8Array[] = []
  let pendingBytes = 0

  async function flush() {
    if (pendingBytes === 0) return
    const merged = new Uint8Array(pendingBytes)
    let offset = 0
    for (const chunk of pending) {
      merged.set(chunk, offset)
      offset += chunk.length
    }
    pending = []
    pendingBytes = 0
    await target.write(merged)
  }

  return new WritableStream<Uint8Array>({
    async write(chunk) {
      pending.push(chunk)
      pendingBytes += chunk.length
      if (pendingBytes >= WRITE_BUFFER_BYTES) await flush()
    },
    async close() {
      await flush()
      await target.close()
    },
    async abort() {
      pending = []
      pendingBytes = 0
      await target.abort().catch(() => {})
    },
  })
}

function failure(
  errorCode: MergeResult['errorCode'],
  detail?: string,
  raw?: string
): MergeResult {
  return {
    success: false,
    outputFile: '',
    totalFiles: 0,
    errorCode,
    ...(detail !== undefined ? { errorDetail: detail } : {}),
    ...(raw !== undefined ? { error: raw } : {}),
  }
}

function isMergeableEntry(entry: Entry): entry is FileEntry {
  return !entry.directory && !isJunkEntry(entry.filename)
}

/** 스캔과 병합이 같은 목록을 봐야 개수와 진행률이 어긋나지 않는다 */
function sortedEntries(entries: Entry[]): FileEntry[] {
  return entries
    .filter(isMergeableEntry)
    .sort((a, b) => compareEntryNames(a.filename, b.filename))
}

/** 첫 번째 이미지의 object URL. 이미지가 없으면 undefined */
async function firstImageThumbnail(entries: FileEntry[]): Promise<string | undefined> {
  const image = entries.find(e => IMAGE_EXTS.has(extname(e.filename).toLowerCase()))
  if (!image) return undefined

  const blob = await image.getData(new BlobWriter())
  const url = URL.createObjectURL(blob)
  liveThumbnails.push(url)
  return url
}

async function scanFolder(ref: FolderRef): Promise<ScanResult> {
  const dir = resolveHandle(ref)

  for (const url of liveThumbnails) URL.revokeObjectURL(url)
  liveThumbnails = []

  const zipNames: string[] = []
  for await (const [name, handle] of dir.entries()) {
    // macOS는 ZIP 파일 자체에도 리소스 포크(`._원본.zip`)를 만든다.
    // 확장자가 .zip이라 그냥 두면 "열 수 없는 ZIP"으로 잡힌다.
    if (handle.kind !== 'file') continue
    if (!name.toLowerCase().endsWith('.zip')) continue
    if (isJunkEntry(name)) continue
    zipNames.push(name)
  }
  zipNames.sort()

  const sortable: SortableZip[] = []
  const skipped: string[] = []

  for (const name of zipNames) {
    try {
      const file = await (await dir.getFileHandle(name)).getFile()
      const reader = new ZipReader(new BlobReader(file))
      const entries = sortedEntries(await reader.getEntries())

      sortable.push({
        info: {
          name,
          path: name,  // 웹에서는 폴더 핸들 기준 파일명이 곧 식별자다
          trailingNumber: parseTrailingNumber(zipBaseName(name)) ?? -1,
          fileCount: entries.length,
          thumbnail: await firstImageThumbnail(entries),
        },
        mtimeMs: file.lastModified,
      })

      await reader.close()
    } catch {
      // 손상됐거나 읽을 수 없는 ZIP — 조용히 버리지 않고 호출자에게 알린다
      skipped.push(name)
    }
  }

  return { files: sortZipFiles(sortable), skipped }
}

async function merge(request: MergeRequest): Promise<MergeResult> {
  const { zipFiles, deleteOriginals, outputFileName } = request

  if (zipFiles.length === 0) return failure('no-files')

  let sourceDir: FileSystemDirectoryHandle
  let outputDir: FileSystemDirectoryHandle
  try {
    sourceDir = resolveHandle(request.source)
    outputDir = resolveHandle(request.output)
  } catch {
    return failure('folder-expired')
  }

  if (!(await ensureWritable(outputDir))) return failure('permission-denied')

  const outputName = normalizeOutputFileName(outputFileName)

  // 아웃풋이 원본 중 하나를 덮어쓰면 읽는 도중 원본이 깨지고,
  // 원본 삭제 옵션까지 켜져 있으면 결과물 자체가 지워진다.
  if (await sourceDir.isSameEntry(outputDir)) {
    const collision = zipFiles.find(zip => zip.name === outputName)
    if (collision) return failure('output-collision', collision.name)
  }

  const totalFiles = zipFiles.reduce((sum, zip) => sum + zip.fileCount, 0)
  let filesWritten = 0
  let lastProgressAt = 0

  function reportProgress(currentZip: number, currentFile: string, force: boolean) {
    const now = Date.now()
    if (!force && now - lastProgressAt < PROGRESS_THROTTLE_MS) return
    lastProgressAt = now
    emitProgress({
      currentZip,
      totalZips: zipFiles.length,
      currentFile,
      filesWritten,
      totalFiles,
    })
  }

  let outputHandle: FileSystemFileHandle
  let writable: FileSystemWritableFileStream
  try {
    outputHandle = await outputDir.getFileHandle(outputName, { create: true })
    writable = await outputHandle.createWritable()
  } catch (e) {
    return failure('permission-denied', undefined, String(e))
  }

  // level 0 = STORE. 이미지는 이미 압축돼 있어 다시 압축할 이유가 없다.
  const zipWriter = new ZipWriter(bufferedWritable(writable), { level: 0 })

  try {
    let globalIndex = 1

    for (let i = 0; i < zipFiles.length; i++) {
      const info = zipFiles[i]
      const file = await (await sourceDir.getFileHandle(info.path)).getFile()
      const reader = new ZipReader(new BlobReader(file))
      const entries = sortedEntries(await reader.getEntries())

      reportProgress(i + 1, info.name, true)

      for (let j = 0; j < entries.length; j++) {
        const entry = entries[j]

        // 소스 항목을 출력 ZIP으로 직접 흘려보낸다. Blob으로 꺼냈다가 다시
        // 넣으면 항목마다 전체 복사가 한 번 더 생겨 눈에 띄게 느려진다.
        const relay = new TransformStream<Uint8Array, Uint8Array>()
        const pump = entry.getData(relay.writable)
        pump.catch(() => {})  // add()가 먼저 실패할 때의 unhandled rejection 방지

        await zipWriter.add(
          sequentialName(globalIndex++, entry.filename),
          { readable: relay.readable },
          {
            level: 0,
            lastModDate: safeDate(entry.lastModDate),
            uncompressedSize: entry.uncompressedSize,
          }
        )
        await pump

        filesWritten++
        reportProgress(i + 1, info.name, j === entries.length - 1)
      }

      await reader.close()
    }

    await zipWriter.close()
  } catch (e) {
    try {
      await zipWriter.close()
    } catch {
      // 이미 실패한 writer — 무시
    }
    // 깨진 결과물을 남기지 않는다
    await outputDir.removeEntry(outputName).catch(() => {})
    return failure('unknown', undefined, String(e))
  }

  const deleteFailed: string[] = []
  if (deleteOriginals) {
    for (const info of zipFiles) {
      try {
        await sourceDir.removeEntry(info.path)
      } catch {
        deleteFailed.push(info.name)
      }
    }
  }

  return {
    success: true,
    outputFile: `${request.output.label}/${outputName}`,
    totalFiles: filesWritten,
    ...(deleteFailed.length > 0 ? { deleteFailed } : {}),
  }
}

export const webPlatform: PlatformAPI = {
  kind: 'web',
  supportsPathInput: false,
  // File System Access API에는 휴지통이 없다 — removeEntry는 영구 삭제다
  deletesToTrash: false,
  available: typeof window !== 'undefined' && typeof window.showDirectoryPicker === 'function',
  unavailableReason: 'no-file-system-access',

  async pickFolder(mode): Promise<FolderRef | null> {
    if (!window.showDirectoryPicker) return null
    try {
      const handle = await window.showDirectoryPicker({ mode })
      return register(handle)
    } catch {
      // 사용자가 취소함
      return null
    }
  },

  async folderFromDrop(event: DragEvent): Promise<FolderRef | null> {
    const item = event.dataTransfer?.items[0]
    if (!item?.getAsFileSystemHandle) return null
    try {
      const handle = await item.getAsFileSystemHandle()
      if (!handle || handle.kind !== 'directory') return null
      return register(handle as FileSystemDirectoryHandle)
    } catch {
      return null
    }
  },

  folderFromPath(): FolderRef | null {
    // 브라우저는 절대경로로 폴더를 열 수 없다
    return null
  },

  scanFolder,
  merge,

  onProgress(callback): () => void {
    progressListeners.add(callback)
    return () => progressListeners.delete(callback)
  },
}
