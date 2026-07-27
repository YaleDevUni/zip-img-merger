import type { ZipFileInfo } from '../types/index'

/** 확장자 대소문자에 관계없이 .zip을 떼어낸다 (`VOL_01.ZIP` → `VOL_01`) */
export function zipBaseName(name: string): string {
  return name.replace(/\.zip$/i, '')
}

/** 1순위: 파일명 끝 숫자 */
export function parseTrailingNumber(base: string): number | null {
  const match = base.match(/(\d+)$/)
  return match ? parseInt(match[1], 10) : null
}

/** 2순위: 파일명 안에 등장하는 첫 번째 숫자 */
export function parseAnyNumber(base: string): number | null {
  const matches = base.match(/\d+/g)
  return matches ? parseInt(matches[0], 10) : null
}

export interface SortableZip {
  info: ZipFileInfo
  mtimeMs: number
}

/**
 * 3단계 폴백 정렬.
 *   1. 모든 파일이 끝 숫자를 가지면 그 숫자로
 *   2. 아니면 파일명 안의 첫 숫자로 (모든 파일이 숫자를 가질 때만)
 *   3. 그것도 안 되면 수정일 순
 * 값이 같은 항목의 상대 순서는 입력 순서를 유지한다.
 */
export function sortZipFiles(entries: SortableZip[]): ZipFileInfo[] {
  const allHaveTrailing = entries.every(e => e.info.trailingNumber !== -1)
  if (allHaveTrailing) {
    return [...entries]
      .sort((a, b) => a.info.trailingNumber - b.info.trailingNumber)
      .map(e => e.info)
  }

  const numbered = entries.map(e => ({
    entry: e,
    n: e.info.trailingNumber !== -1
      ? e.info.trailingNumber
      : parseAnyNumber(zipBaseName(e.info.name)),
  }))

  if (numbered.every(x => x.n !== null)) {
    return numbered
      .sort((a, b) => a.n! - b.n!)
      .map(x => x.entry.info)
  }

  return [...entries]
    .sort((a, b) => a.mtimeMs - b.mtimeMs)
    .map(e => e.info)
}

/** 압축 프로그램이 끼워 넣는 OS 메타데이터 파일명 */
const JUNK_BASENAMES = new Set(['.ds_store', 'thumbs.db', 'desktop.ini'])

/**
 * 아카이브에 딸려온 OS 메타데이터인가.
 *
 * macOS는 ZIP을 만들 때 파일마다 AppleDouble 리소스 포크(`._원본이름`)를 넣고,
 * 이를 `__MACOSX/` 폴더 아래 모아두기도 한다. 확장자가 원본과 같아서
 * (`._cover.jpg`) 그냥 두면 이미지로 오인돼 썸네일과 페이지 번호를 망친다.
 */
export function isJunkEntry(entryPath: string): boolean {
  const segments = entryPath.split('/')
  if (segments.includes('__MACOSX')) return true

  const base = segments[segments.length - 1]
  if (!base) return false
  if (base.startsWith('._')) return true

  return JUNK_BASENAMES.has(base.toLowerCase())
}

/** ZIP 내부 항목을 페이지 순서대로 (숫자 인식 자연 정렬) */
export function compareEntryNames(a: string, b: string): number {
  return a.localeCompare(b, undefined, { numeric: true })
}

/** 첫 ZIP 이름에서 끝 숫자와 구분자를 떼고 `_merged.zip`을 붙인다 */
export function deriveOutputFileName(zipFiles: ZipFileInfo[]): string {
  if (zipFiles.length === 0) return 'merged.zip'
  const base = zipBaseName(zipFiles[0].name)
  const stripped = base.replace(/[\s_\-]*\d+$/, '') || base
  return stripped + '_merged.zip'
}

/** 입력된 아웃풋 파일명을 정규화한다 (빈 값 대체, .zip 보장, 경로 이탈 방지) */
export function normalizeOutputFileName(outputFileName: string): string {
  const trimmed = outputFileName.trim() || 'merged.zip'
  const withExt = /\.zip$/i.test(trimmed) ? trimmed : `${trimmed}.zip`
  // 경로 구분자를 제거해 아웃풋 폴더를 벗어나지 못하게 한다
  return withExt.replace(/[/\\]/g, '_')
}

export const IMAGE_EXTS = new Set([
  '.jpg', '.jpeg', '.png', '.webp', '.gif', '.avif', '.bmp',
])

export const MIME_BY_EXT: Record<string, string> = {
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.avif': 'image/avif',
  '.bmp': 'image/bmp',
}

/** 파일명에서 확장자를 뽑는다 (`.` 포함, 원래 대소문자 유지, 없으면 빈 문자열) */
export function extname(name: string): string {
  const base = name.slice(name.lastIndexOf('/') + 1)
  const dot = base.lastIndexOf('.')
  return dot <= 0 ? '' : base.slice(dot)
}

/** 전역 연번 파일명 (`00001.jpg`) */
export function sequentialName(index: number, sourceName: string): string {
  return String(index).padStart(5, '0') + extname(sourceName)
}
