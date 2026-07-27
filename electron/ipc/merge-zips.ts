import fs from 'fs'
import path from 'path'
import JSZip from 'jszip'
import { ZipFile } from 'yazl'
import type { IpcMainInvokeEvent } from 'electron'
import type { MergeErrorCode, MergeOptions, MergeProgress, MergeResult } from '../../src/types/index'
import {
  compareEntryNames,
  isJunkEntry,
  normalizeOutputFileName,
  sequentialName,
} from '../../src/lib/sort'

const PROGRESS_THROTTLE_MS = 100

// ZIP 타임스탬프가 표현할 수 있는 연도 범위
const ZIP_MIN_YEAR = 1980
const ZIP_MAX_YEAR = 2107

/** 진행 상황을 렌더러로 보낼 수 있는 최소한의 인터페이스 (테스트에서 대체 가능) */
export interface ProgressSink {
  send(channel: string, progress: MergeProgress): void
}

function progressSink(event: IpcMainInvokeEvent | ProgressSink): ProgressSink {
  return 'sender' in event ? event.sender : event
}

function isSamePath(a: string, b: string): boolean {
  const left = path.resolve(a)
  const right = path.resolve(b)
  // macOS/Windows의 기본 파일시스템은 대소문자를 구분하지 않는다
  return process.platform === 'linux'
    ? left === right
    : left.toLowerCase() === right.toLowerCase()
}

/** 입력된 파일명을 아웃풋 폴더 안의 절대 경로로 정규화한다 */
export function resolveOutputFilePath(outputPath: string, outputFileName: string): string {
  return path.join(outputPath, normalizeOutputFileName(outputFileName))
}

/** ZIP이 표현할 수 없는 날짜는 현재 시각으로 대체 */
function safeMtime(date: Date | undefined): Date {
  if (!date || Number.isNaN(date.getTime())) return new Date()
  const year = date.getFullYear()
  return year < ZIP_MIN_YEAR || year > ZIP_MAX_YEAR ? new Date() : date
}

function deferred<T>() {
  let resolve!: (value: T) => void
  let reject!: (reason: unknown) => void
  const promise = new Promise<T>((res, rej) => {
    resolve = res
    reject = rej
  })
  return { promise, resolve, reject }
}

function failure(errorCode: MergeErrorCode, detail?: string, raw?: string): MergeResult {
  return {
    success: false,
    outputFile: '',
    totalFiles: 0,
    errorCode,
    ...(detail !== undefined ? { errorDetail: detail } : {}),
    ...(raw !== undefined ? { error: raw } : {}),
  }
}

/**
 * 원본을 치우는 방법. 실제 앱은 `shell.trashItem`(휴지통)을 넘긴다.
 * 이 모듈이 electron을 직접 import하면 Node 테스트에서 돌지 않으므로 주입받는다.
 */
export type DisposeFile = (filePath: string) => Promise<void>

export async function mergeZips(
  event: IpcMainInvokeEvent | ProgressSink,
  options: MergeOptions,
  disposeFile: DisposeFile
): Promise<MergeResult> {
  const { zipFiles, deleteOriginals, outputPath, outputFileName } = options

  if (zipFiles.length === 0) return failure('no-files')
  if (!outputPath.trim()) return failure('no-output-folder')

  try {
    const stat = await fs.promises.stat(outputPath)
    if (!stat.isDirectory()) return failure('output-not-found', outputPath)
  } catch {
    return failure('output-not-found', outputPath)
  }

  const outputFilePath = resolveOutputFilePath(outputPath, outputFileName)

  // 아웃풋이 원본 중 하나를 덮어쓰면 읽는 도중 원본이 깨지고,
  // 원본 삭제 옵션까지 켜져 있으면 결과물 자체가 지워진다.
  const collision = zipFiles.find(zip => isSamePath(zip.path, outputFilePath))
  if (collision) return failure('output-collision', collision.name)

  const sink = progressSink(event)
  const totalFiles = zipFiles.reduce((sum, zip) => sum + zip.fileCount, 0)
  const zipfile = new ZipFile()
  const output = fs.createWriteStream(outputFilePath)

  const aborted = deferred<never>()
  aborted.promise.catch(() => {})  // 아무도 기다리지 않을 때의 unhandled rejection 방지
  output.on('error', aborted.reject)
  zipfile.outputStream.on('error', aborted.reject)

  const closed = new Promise<void>(resolve => output.on('close', resolve))
  zipfile.outputStream.pipe(output)

  let filesWritten = 0
  let lastProgressAt = 0

  function reportProgress(currentZip: number, currentFile: string, force: boolean) {
    const now = Date.now()
    if (!force && now - lastProgressAt < PROGRESS_THROTTLE_MS) return
    lastProgressAt = now
    const progress: MergeProgress = {
      currentZip,
      totalZips: zipFiles.length,
      currentFile,
      filesWritten,
      totalFiles,
    }
    try {
      sink.send('merge-progress', progress)
    } catch {
      // 창이 닫혔을 뿐 병합은 계속 진행한다
    }
  }

  try {
    let globalIndex = 1

    for (let i = 0; i < zipFiles.length; i++) {
      const info = zipFiles[i]
      const buffer = await fs.promises.readFile(info.path)
      const source = await JSZip.loadAsync(buffer)

      const entries = Object.values(source.files)
        .filter(f => !f.dir && !isJunkEntry(f.name))
        .sort((a, b) => compareEntryNames(a.name, b.name))

      reportProgress(i + 1, info.name, true)

      if (entries.length === 0) continue

      const zipDone = deferred<void>()

      entries.forEach((entry, index) => {
        const name = sequentialName(globalIndex++, entry.name)
        const isLast = index === entries.length - 1

        // addReadStreamLazy는 yazl이 그 엔트리를 쓸 차례가 됐을 때만 콜백을 호출한다.
        // 덕분에 엔트리 데이터가 한 번에 하나씩만 메모리에 올라온다.
        zipfile.addReadStreamLazy(
          name,
          { compress: false, mtime: safeMtime(entry.date) },
          cb => {
            let stream: NodeJS.ReadableStream
            try {
              stream = entry.nodeStream('nodebuffer')
            } catch (e) {
              zipDone.reject(e)
              cb(e, null as unknown as NodeJS.ReadableStream)
              return
            }
            stream.on('error', zipDone.reject)
            stream.on('end', () => {
              filesWritten++
              reportProgress(i + 1, info.name, isLast)
              if (isLast) zipDone.resolve()
            })
            cb(null, stream)
          }
        )
      })

      // 이 ZIP의 엔트리가 전부 기록될 때까지 기다린다.
      // 다음 ZIP을 미리 읽지 않으므로 메모리 사용량이 소스 ZIP 하나 크기로 유지된다.
      await Promise.race([zipDone.promise, aborted.promise])
    }

    zipfile.end()
    await Promise.race([closed, aborted.promise])
  } catch (e) {
    output.destroy()
    // 깨진 결과물을 남기지 않는다
    await fs.promises.rm(outputFilePath, { force: true }).catch(() => {})
    return failure('unknown', undefined, String(e))
  }

  const deleteFailed: string[] = []
  if (deleteOriginals) {
    for (const info of zipFiles) {
      try {
        await disposeFile(info.path)
      } catch {
        deleteFailed.push(info.name)
      }
    }
  }

  return {
    success: true,
    outputFile: outputFilePath,
    totalFiles: filesWritten,
    ...(deleteFailed.length > 0 ? { deleteFailed } : {}),
  }
}
