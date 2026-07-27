import { contextBridge, ipcRenderer, webUtils } from 'electron'
import type { MergeOptions, MergeProgress } from '../src/types/index'

contextBridge.exposeInMainWorld('electronAPI', {
  scanFolder: (folderPath: string) =>
    ipcRenderer.invoke('scan-folder', folderPath),

  mergeZips: (options: MergeOptions) =>
    ipcRenderer.invoke('merge-zips', options),

  selectFolder: () =>
    ipcRenderer.invoke('select-folder'),

  // File.path는 Electron 32에서 제거됐다. webUtils가 공식 대체 API이며,
  // 반드시 preload에서 호출해야 한다.
  getPathForFile: (file: File): string => {
    try {
      return webUtils.getPathForFile(file)
    } catch {
      return (file as File & { path?: string }).path ?? ''
    }
  },

  onMergeProgress: (callback: (progress: MergeProgress) => void) => {
    const handler = (_event: Electron.IpcRendererEvent, progress: MergeProgress) =>
      callback(progress)
    ipcRenderer.on('merge-progress', handler)
    return () => ipcRenderer.removeListener('merge-progress', handler)
  },
})
