import type { MergeErrorCode } from '../types/index'
import type { Messages } from './messages'

/** 플랫폼이 돌려준 오류 코드를 현재 언어의 문장으로 바꾼다 */
export function translateError(
  t: Messages,
  code: MergeErrorCode | undefined,
  detail: string | undefined,
  raw: string | undefined
): string {
  switch (code) {
    case 'no-files': return t.errNoFiles
    case 'no-output-folder': return t.errNoOutputFolder
    case 'output-not-found': return t.errOutputNotFound(detail ?? '')
    case 'output-collision': return t.errOutputCollision(detail ?? '')
    case 'permission-denied': return t.errPermissionDenied
    case 'folder-expired': return t.errFolderExpired
    case 'unknown':
    default:
      return t.errUnknown(raw ?? detail ?? '')
  }
}
