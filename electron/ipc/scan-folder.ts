import fs from 'fs'
import path from 'path'
import JSZip from 'jszip'
import type { ZipFileInfo } from '../../src/types/index'

// 1순위: 파일명 끝 숫자
function parseTrailingNumber(base: string): number | null {
  const match = base.match(/(\d+)$/)
  return match ? parseInt(match[1], 10) : null
}

// 2순위: 파일명 안의 첫 번째 숫자 (연속된 숫자 중 가장 긴 것)
function parseAnyNumber(base: string): number | null {
  const matches = base.match(/\d+/g)
  if (!matches) return null
  // 숫자 중 가장 긴 것 (e.g. "vol2_part10" → 10이 더 의미있을 수 있으나 첫번째로)
  return parseInt(matches[0], 10)
}

export async function scanFolder(folderPath: string): Promise<ZipFileInfo[]> {
  let entries: string[]
  try {
    entries = fs.readdirSync(folderPath)
  } catch {
    return []
  }

  const zipEntries = entries.filter(e => e.toLowerCase().endsWith('.zip'))
  const results: ZipFileInfo[] = []

  for (const name of zipEntries) {
    const filePath = path.join(folderPath, name)
    const base = path.basename(name, '.zip')

    let fileCount = 0
    let thumbnail: string | undefined
    try {
      const buffer = fs.readFileSync(filePath)
      const zip = await JSZip.loadAsync(buffer)
      const allFiles = Object.values(zip.files).filter(f => !f.dir)
      fileCount = allFiles.length

      const imageExts = new Set(['.jpg', '.jpeg', '.png', '.webp', '.gif', '.avif', '.bmp'])
      const firstImage = allFiles
        .filter(f => imageExts.has(path.extname(f.name).toLowerCase()))
        .sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }))[0]

      if (firstImage) {
        const imgBuffer = await firstImage.async('nodebuffer')
        const ext = path.extname(firstImage.name).toLowerCase()
        const mime = ext === '.png' ? 'image/png'
          : ext === '.webp' ? 'image/webp'
          : ext === '.gif' ? 'image/gif'
          : ext === '.avif' ? 'image/avif'
          : 'image/jpeg'
        thumbnail = `data:${mime};base64,${imgBuffer.toString('base64')}`
      }
    } catch {
      continue
    }

    const trailingNumber = parseTrailingNumber(base)
    results.push({ name, path: filePath, trailingNumber: trailingNumber ?? -1, fileCount, thumbnail })
  }

  // 정렬 전략 결정
  const allHaveTrailing = results.every(r => r.trailingNumber !== -1)

  if (allHaveTrailing) {
    // 1순위: 모두 끝 숫자 있음 → 끝 숫자로 정렬
    results.sort((a, b) => a.trailingNumber - b.trailingNumber)
  } else {
    // 2순위: 파일명 안의 숫자로 정렬 시도
    const withAnyNum = results.map(r => ({
      r,
      n: r.trailingNumber !== -1 ? r.trailingNumber : parseAnyNumber(path.basename(r.name, '.zip')),
    }))

    const allHaveAny = withAnyNum.every(({ n }) => n !== null)

    if (allHaveAny) {
      withAnyNum.sort((a, b) => (a.n ?? 0) - (b.n ?? 0))
      results.length = 0
      withAnyNum.forEach(({ r }) => results.push(r))
    } else {
      // 3순위: 수정일 순
      results.sort((a, b) => {
        const mtimeA = fs.statSync(a.path).mtimeMs
        const mtimeB = fs.statSync(b.path).mtimeMs
        return mtimeA - mtimeB
      })
    }
  }

  // trailingNumber가 -1이면 표시용으로 정렬 순서(index)로 대체
  results.forEach((r, i) => {
    if (r.trailingNumber === -1) r.trailingNumber = i + 1
  })

  return results
}
