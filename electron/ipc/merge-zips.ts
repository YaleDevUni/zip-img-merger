import fs from 'fs'
import path from 'path'
import JSZip from 'jszip'
import type { IpcMainInvokeEvent } from 'electron'
import type { MergeOptions, MergeResult } from '../../src/types/index'

export async function mergeZips(
  event: IpcMainInvokeEvent,
  options: MergeOptions
): Promise<MergeResult> {
  try {
    const { zipFiles, deleteOriginals, outputPath, outputFileName } = options
    const outputZip = new JSZip()
    let globalIndex = 1

    for (let i = 0; i < zipFiles.length; i++) {
      const zipInfo = zipFiles[i]
      const buffer = fs.readFileSync(zipInfo.path)
      const sourceZip = await JSZip.loadAsync(buffer)

      const files = Object.values(sourceZip.files)
        .filter(f => !f.dir)
        .sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }))

      for (const file of files) {
        const ext = path.extname(file.name)
        const newName = globalIndex.toString().padStart(5, '0') + ext
        const fileBuffer = await file.async('nodebuffer')
        outputZip.file(newName, fileBuffer)
        globalIndex++
      }

      event.sender.send('merge-progress', {
        current: i + 1,
        total: zipFiles.length,
        currentFile: zipInfo.name,
      })
    }

    const safeFileName = outputFileName.trim() || 'merged.zip'
    const outputFilePath = path.join(outputPath, safeFileName.endsWith('.zip') ? safeFileName : safeFileName + '.zip')

    const content = await outputZip.generateAsync({
      type: 'nodebuffer',
      compression: 'STORE',
    })
    fs.writeFileSync(outputFilePath, content)

    if (deleteOriginals) {
      for (const zipInfo of zipFiles) {
        fs.unlinkSync(zipInfo.path)
      }
    }

    return { success: true, outputFile: outputFilePath, totalFiles: globalIndex - 1 }
  } catch (e) {
    return { success: false, outputFile: '', totalFiles: 0, error: String(e) }
  }
}
