import type { ZipFileInfo } from '../types/index'
import { sortZipFiles, type SortableZip } from './sort'

/**
 * 목록은 한 폴더의 스냅샷이 아니라 사용자가 쌓아 올리는 것이다.
 * 폴더든 개별 ZIP이든 계속 더할 수 있고, 이미 담긴 것은 다시 담지 않는다.
 */
export interface AppendResult {
  zipFiles: ZipFileInfo[]
  /** 실제로 새로 들어간 항목 */
  added: ZipFileInfo[]
  /** 이미 목록에 있어서 걸러진 항목 이름 */
  duplicates: string[]
}

/**
 * 새 항목을 목록 뒤에 붙인다.
 *
 * 같은 파일인지는 `path`(플랫폼이 준 식별자)로 판단한다. 웹 어댑터는 파일
 * 핸들이 같으면 같은 토큰을 돌려주므로, 다른 폴더에 있는 동명이인은 서로
 * 다른 항목으로 남고 진짜 같은 파일만 걸러진다.
 */
export function appendZips(existing: ZipFileInfo[], incoming: ZipFileInfo[]): AppendResult {
  const seen = new Set(existing.map(z => z.path))
  const added: ZipFileInfo[] = []
  const duplicates: string[] = []

  for (const zip of incoming) {
    if (seen.has(zip.path)) {
      duplicates.push(zip.name)
      continue
    }
    seen.add(zip.path)
    added.push(zip)
  }

  return { zipFiles: added.length > 0 ? [...existing, ...added] : existing, added, duplicates }
}

/**
 * 목록 전체를 정렬 규칙(끝 숫자 → 아무 숫자 → 수정일)으로 다시 세운다.
 * 여러 폴더에서 모아 담으면 담은 순서가 곧 읽는 순서는 아니기 때문에 필요하다.
 */
export function resortZips(zipFiles: ZipFileInfo[]): ZipFileInfo[] {
  const sortable: SortableZip[] = zipFiles.map(info => ({ info, mtimeMs: info.mtimeMs ?? 0 }))
  return sortZipFiles(sortable)
}

/** 출처가 둘 이상이면 목록에 출처를 같이 보여줘야 구분이 된다 */
export function hasMixedOrigins(zipFiles: ZipFileInfo[]): boolean {
  return new Set(zipFiles.map(z => z.origin ?? '')).size > 1
}
