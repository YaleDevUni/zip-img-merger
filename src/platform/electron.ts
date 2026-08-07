import type { ElectronAPI, MergeProgress, MergeResult, ScanResult } from '../types/index'
import type { FolderRef, MergeRequest, PlatformAPI } from './types'

/**
 * @deprecated Electron 빌드는 더 이상 개발하지 않는다. 웹(File System Access API)
 * 버전이 기준이며, 새 기능은 웹에만 들어간다. 이 어댑터는 폴더 단위 스캔만
 * 지원한다 — 여러 폴더에서 모아 담거나 ZIP을 개별로 고르는 건 웹 전용이다.
 */

/** 이 어댑터는 preload가 electronAPI를 주입했을 때만 선택된다 (platform/index.ts) */
function api(): ElectronAPI {
  const injected = window.electronAPI
  if (!injected) throw new Error('electronAPI is not available in this context')
  return injected
}

/** Electron에서는 token이 곧 절대경로다 */
function refFromPath(path: string): FolderRef {
  return { token: path, label: path }
}

export const electronPlatform: PlatformAPI = {
  kind: 'electron',
  supportsPathInput: true,
  supportsFilePick: false,
  deletesToTrash: true,
  available: true,

  async pickFolder(): Promise<FolderRef | null> {
    const selected = await api().selectFolder()
    return selected ? refFromPath(selected) : null
  },

  async folderFromDrop(event: DragEvent): Promise<FolderRef | null> {
    const file = event.dataTransfer?.files[0]
    if (!file) return null
    const path = api().getPathForFile(file)
    return path ? refFromPath(path) : null
  },

  folderFromPath(path: string): FolderRef | null {
    const trimmed = path.trim()
    return trimmed ? refFromPath(trimmed) : null
  },

  scanFolder(ref: FolderRef): Promise<ScanResult> {
    return api().scanFolder(ref.token)
  },

  merge(request: MergeRequest): Promise<MergeResult> {
    return api().mergeZips({
      folderPath: request.source?.token ?? '',
      zipFiles: request.zipFiles,
      deleteOriginals: request.deleteOriginals,
      outputPath: request.output.token,
      outputFileName: request.outputFileName,
    })
  },

  onProgress(callback: (progress: MergeProgress) => void): () => void {
    return api().onMergeProgress(callback)
  },
}
