import fs from 'fs'
import path from 'path'
import JSZip from 'jszip'
import type { ScanResult } from '../../src/types/index'
import {
  IMAGE_EXTS,
  MIME_BY_EXT,
  compareEntryNames,
  isJunkEntry,
  parseTrailingNumber,
  sortZipFiles,
  zipBaseName,
  type SortableZip,
} from '../../src/lib/sort'

/** 병합 대상이 되는 항목만 (디렉터리와 OS 메타데이터 제외) */
function contentEntries(zip: JSZip) {
  return Object.values(zip.files).filter(f => !f.dir && !isJunkEntry(f.name))
}

/** 첫 번째 이미지의 data URL. 이미지가 없으면 undefined */
async function firstImageThumbnail(zip: JSZip): Promise<string | undefined> {
  const image = contentEntries(zip)
    .filter(f => IMAGE_EXTS.has(path.extname(f.name).toLowerCase()))
    .sort((a, b) => compareEntryNames(a.name, b.name))[0]

  if (!image) return undefined

  const buffer = await image.async('nodebuffer')
  const mime = MIME_BY_EXT[path.extname(image.name).toLowerCase()] ?? 'image/jpeg'
  return `data:${mime};base64,${buffer.toString('base64')}`
}

export async function scanFolder(folderPath: string): Promise<ScanResult> {
  let entries: string[]
  try {
    entries = await fs.promises.readdir(folderPath)
  } catch {
    return { files: [], skipped: [] }
  }

  // macOS는 ZIP 파일 자체에도 리소스 포크(`._원본.zip`)를 만든다.
  // 확장자가 .zip이라 그냥 두면 "열 수 없는 ZIP"으로 잡힌다.
  const zipNames = entries
    .filter(e => e.toLowerCase().endsWith('.zip') && !isJunkEntry(e))
    .sort()
  const sortable: SortableZip[] = []
  const skipped: string[] = []

  for (const name of zipNames) {
    const filePath = path.join(folderPath, name)

    try {
      const stat = await fs.promises.stat(filePath)
      if (!stat.isFile()) continue

      const buffer = await fs.promises.readFile(filePath)
      const zip = await JSZip.loadAsync(buffer)
      const fileCount = contentEntries(zip).length

      sortable.push({
        info: {
          name,
          path: filePath,
          trailingNumber: parseTrailingNumber(zipBaseName(name)) ?? -1,
          fileCount,
          thumbnail: await firstImageThumbnail(zip),
        },
        mtimeMs: stat.mtimeMs,
      })
    } catch {
      // 손상됐거나 읽을 수 없는 ZIP — 조용히 버리지 않고 호출자에게 알린다
      skipped.push(name)
    }
  }

  return { files: sortZipFiles(sortable), skipped }
}
