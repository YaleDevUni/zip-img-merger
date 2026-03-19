import { contextBridge, ipcRenderer } from 'electron'
import type { MergeOptions, MergeProgress } from '../src/types/index'

contextBridge.exposeInMainWorld('electronAPI', {
  scanFolder: (folderPath: string) =>
    ipcRenderer.invoke('scan-folder', folderPath),

  mergeZips: (options: MergeOptions) =>
    ipcRenderer.invoke('merge-zips', options),

  selectFolder: () =>
    ipcRenderer.invoke('select-folder'),

  onMergeProgress: (callback: (progress: MergeProgress) => void) => {
    const handler = (_event: Electron.IpcRendererEvent, progress: MergeProgress) =>
      callback(progress)
    ipcRenderer.on('merge-progress', handler)
    return () => ipcRenderer.removeListener('merge-progress', handler)
  },
})
