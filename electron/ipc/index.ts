import { ipcMain, dialog } from 'electron'
import { scanFolder } from './scan-folder'
import { mergeZips } from './merge-zips'
import type { MergeOptions } from '../../src/types/index'

export function registerIpcHandlers() {
  ipcMain.handle('scan-folder', (_event, folderPath: string) =>
    scanFolder(folderPath)
  )

  ipcMain.handle('merge-zips', (event, options: MergeOptions) =>
    mergeZips(event, options)
  )

  ipcMain.handle('select-folder', async () => {
    const result = await dialog.showOpenDialog({ properties: ['openDirectory'] })
    return result.canceled ? null : result.filePaths[0]
  })
}
