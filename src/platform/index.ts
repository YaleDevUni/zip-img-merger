import { electronPlatform } from './electron'
import { webPlatform } from './web'
import type { PlatformAPI } from './types'

/**
 * preload 스크립트가 주입한 electronAPI가 있으면 Electron, 없으면 브라우저다.
 * 같은 React UI가 두 환경 모두에서 동작한다.
 */
export const platform: PlatformAPI =
  typeof window !== 'undefined' && window.electronAPI ? electronPlatform : webPlatform

export type { FolderRef, MergeRequest, PlatformAPI, ZipAddResult } from './types'
