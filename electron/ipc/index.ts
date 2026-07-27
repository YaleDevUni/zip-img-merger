import { ipcMain, dialog, shell } from 'electron'
import { scanFolder } from './scan-folder'
import { mergeZips } from './merge-zips'
import type { MergeOptions } from '../../src/types/index'

/**
 * 원본은 지우지 않고 휴지통으로 보낸다. 되돌릴 수 있어야 하는 동작이다.
 * (fs.unlink는 휴지통을 거치지 않고 바로 사라진다)
 */
const trashFile = (filePath: string) => shell.trashItem(filePath)

export function registerIpcHandlers() {
  ipcMain.handle('scan-folder', (_event, folderPath: string) =>
    scanFolder(folderPath)
  )

  ipcMain.handle('merge-zips', (event, options: MergeOptions) =>
    mergeZips(event, options, trashFile)
  )

  ipcMain.handle('select-folder', async () => {
    const result = await dialog.showOpenDialog({ properties: ['openDirectory'] })
    return result.canceled ? null : result.filePaths[0]
  })
}
