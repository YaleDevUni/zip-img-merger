import {
  BlobReader,
  BlobWriter,
  ZipReader,
  ZipWriter,
  type Entry,
  type FileEntry,
} from '@zip.js/zip.js'
import type { MergeProgress, MergeResult, ScanResult, ZipFileInfo } from '../types/index'
import type { FolderRef, MergeRequest, PlatformAPI, ZipAddResult } from './types'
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

/**
 * 목록에 담긴 ZIP 하나하나의 출처.
 *
 * 예전에는 "소스 폴더 하나 + 그 안의 파일명"으로 원본을 다시 열었지만,
 * 이제 목록은 여러 폴더에서, 혹은 파일 선택기에서 모은 것이 섞인다.
 * 그래서 파일 핸들을 항목별로 들고 있고 `ZipFileInfo.path`가 그 키다.
 */
interface ZipSource {
  handle: FileSystemFileHandle
  /** 폴더를 스캔해서 들어온 경우의 부모 디렉터리. 파일로 골랐다면 null */
  dir: FileSystemDirectoryHandle | null
  info: ZipFileInfo
  mtimeMs: number
}

const zipSources = new Map<string, ZipSource>()
let nextZipToken = 1

const progressListeners = new Set<(progress: MergeProgress) => void>()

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

async function ensureWritable(handle: FileSystemHandle): Promise<boolean> {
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
  return URL.createObjectURL(blob)
}

/** 확장자가 .zip이고 OS가 끼워 넣은 리소스 포크(`._원본.zip`)가 아닌가 */
function looksLikeZip(name: string): boolean {
  return name.toLowerCase().endsWith('.zip') && !isJunkEntry(name)
}

/** 이미 담긴 것과 같은 파일인가. 이름이 같을 때만 실제 핸들을 비교한다 */
async function findRegistered(handle: FileSystemFileHandle): Promise<ZipSource | null> {
  for (const source of zipSources.values()) {
    if (source.handle.name !== handle.name) continue
    if (await source.handle.isSameEntry(handle)) return source
  }
  return null
}

/**
 * ZIP 하나를 읽어 레지스트리에 등록한다.
 * 이미 담긴 파일이면 새로 읽지 않고 기존 항목을 그대로 돌려준다
 * (썸네일 object URL이 중복으로 생기지 않게).
 * 열 수 없으면 예외를 던진다 — 호출자가 skipped로 모은다.
 */
async function registerZip(
  handle: FileSystemFileHandle,
  dir: FileSystemDirectoryHandle | null,
  origin: string
): Promise<SortableZip> {
  const existing = await findRegistered(handle)
  if (existing) return { info: existing.info, mtimeMs: existing.mtimeMs }

  const file = await handle.getFile()
  const reader = new ZipReader(new BlobReader(file))
  const entries = sortedEntries(await reader.getEntries())
  const thumbnail = await firstImageThumbnail(entries)
  await reader.close()

  const token = `zip:${nextZipToken++}`
  const info: ZipFileInfo = {
    name: handle.name,
    path: token,
    trailingNumber: parseTrailingNumber(zipBaseName(handle.name)) ?? -1,
    fileCount: entries.length,
    mtimeMs: file.lastModified,
    ...(origin ? { origin } : {}),
    ...(thumbnail ? { thumbnail } : {}),
  }

  zipSources.set(token, { handle, dir, info, mtimeMs: file.lastModified })
  return { info, mtimeMs: file.lastModified }
}

/** 폴더 안의 ZIP을 모두 읽는다 (하위 폴더는 보지 않는다) */
async function collectFromDirectory(
  dir: FileSystemDirectoryHandle,
  into: SortableZip[],
  skipped: string[]
): Promise<void> {
  const zipNames: string[] = []
  for await (const [name, handle] of dir.entries()) {
    if (handle.kind !== 'file') continue
    if (!looksLikeZip(name)) continue
    zipNames.push(name)
  }
  zipNames.sort()

  for (const name of zipNames) {
    try {
      into.push(await registerZip(await dir.getFileHandle(name), dir, dir.name))
    } catch {
      // 손상됐거나 읽을 수 없는 ZIP — 조용히 버리지 않고 호출자에게 알린다
      skipped.push(name)
    }
  }
}

async function scanFolder(ref: FolderRef): Promise<ScanResult> {
  const dir = resolveHandle(ref)
  const sortable: SortableZip[] = []
  const skipped: string[] = []

  await collectFromDirectory(dir, sortable, skipped)

  return { files: sortZipFiles(sortable), skipped }
}

async function pickZipFiles(): Promise<ZipAddResult> {
  if (!window.showOpenFilePicker) return { files: [], skipped: [] }

  let handles: FileSystemFileHandle[]
  try {
    handles = await window.showOpenFilePicker({
      multiple: true,
      types: [{ description: 'ZIP', accept: { 'application/zip': ['.zip'] } }],
    })
  } catch {
    // 사용자가 취소함
    return { files: [], skipped: [] }
  }

  const sortable: SortableZip[] = []
  const skipped: string[] = []

  for (const handle of handles) {
    try {
      // 파일 선택기로 고른 파일은 부모 폴더를 알 수 없다 (dir = null)
      sortable.push(await registerZip(handle, null, ''))
    } catch {
      skipped.push(handle.name)
    }
  }

  return { files: sortZipFiles(sortable), skipped }
}

async function zipsFromDrop(event: DragEvent): Promise<ZipAddResult> {
  const items = Array.from(event.dataTransfer?.items ?? [])
  // DataTransferItemList는 핸들러가 끝나면 비워진다. await 하기 전에
  // 모든 핸들 요청을 걸어둬야 두 번째 항목부터 사라지지 않는다.
  const pending = items.map(item => item.getAsFileSystemHandle?.() ?? Promise.resolve(null))
  const handles = await Promise.all(pending.map(p => p.catch(() => null)))

  const sortable: SortableZip[] = []
  const skipped: string[] = []
  let folder: FolderRef | undefined

  for (const handle of handles) {
    if (!handle) continue

    if (handle.kind === 'directory') {
      const dir = handle as FileSystemDirectoryHandle
      // 폴더를 떨어뜨렸다면 아웃풋 기본값 후보로도 쓴다
      if (!folder) folder = register(dir)
      await collectFromDirectory(dir, sortable, skipped)
      continue
    }

    if (!looksLikeZip(handle.name)) continue
    try {
      sortable.push(await registerZip(handle as FileSystemFileHandle, null, ''))
    } catch {
      skipped.push(handle.name)
    }
  }

  return { files: sortZipFiles(sortable), skipped, ...(folder ? { folder } : {}) }
}

/** 목록에서 빠진 항목의 썸네일 URL과 핸들을 놓아준다 */
function release(paths: string[]): void {
  for (const path of paths) {
    const source = zipSources.get(path)
    if (!source) continue
    if (source.info.thumbnail) URL.revokeObjectURL(source.info.thumbnail)
    zipSources.delete(path)
  }
}

/** 원본 삭제. 부모 폴더를 알면 그쪽으로, 모르면 핸들 자신을 지운다 */
async function removeOriginal(source: ZipSource): Promise<void> {
  if (source.dir) {
    await source.dir.removeEntry(source.handle.name)
    return
  }
  if (!source.handle.remove) throw new Error('remove() is not supported in this browser')
  if (!(await ensureWritable(source.handle))) throw new Error('write permission denied')
  await source.handle.remove()
}

async function merge(request: MergeRequest): Promise<MergeResult> {
  const { zipFiles, deleteOriginals, outputFileName } = request

  if (zipFiles.length === 0) return failure('no-files')

  let outputDir: FileSystemDirectoryHandle
  const sources: ZipSource[] = []
  try {
    outputDir = resolveHandle(request.output)
    for (const info of zipFiles) {
      const source = zipSources.get(info.path)
      // 새로고침 등으로 핸들이 사라졌다 — 폴더 만료와 같은 상황이다
      if (!source) throw new FolderExpiredError(info.path)
      sources.push(source)
    }
  } catch {
    return failure('folder-expired')
  }

  if (!(await ensureWritable(outputDir))) return failure('permission-denied')

  const outputName = normalizeOutputFileName(outputFileName)

  // 아웃풋이 원본 중 하나를 덮어쓰면 읽는 도중 원본이 깨지고,
  // 원본 삭제 옵션까지 켜져 있으면 결과물 자체가 지워진다.
  // 원본이 여러 폴더에서 왔으므로 이름이 아니라 핸들로 따진다.
  try {
    const existing = await outputDir.getFileHandle(outputName)
    for (const source of sources) {
      if (await source.handle.isSameEntry(existing)) {
        return failure('output-collision', source.info.name)
      }
    }
  } catch {
    // 아직 없는 파일이면 충돌할 원본도 없다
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

    for (let i = 0; i < sources.length; i++) {
      const info = sources[i].info
      const file = await sources[i].handle.getFile()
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
    for (const source of sources) {
      try {
        await removeOriginal(source)
      } catch {
        deleteFailed.push(source.info.name)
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
  supportsFilePick: true,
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
  pickZipFiles,
  zipsFromDrop,
  release,
  merge,

  onProgress(callback): () => void {
    progressListeners.add(callback)
    return () => progressListeners.delete(callback)
  },
}
