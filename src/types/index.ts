export interface ZipFileInfo {
  name: string
  path: string
  trailingNumber: number
  fileCount: number
  thumbnail?: string  // base64 data URL of first image
}

export interface MergeOptions {
  folderPath: string
  zipFiles: ZipFileInfo[]
  deleteOriginals: boolean
  outputPath: string
  outputFileName: string
}

export interface MergeResult {
  success: boolean
  outputFile: string
  totalFiles: number
  error?: string
}

export interface MergeProgress {
  current: number
  total: number
  currentFile: string
}

export interface ElectronAPI {
  scanFolder: (folderPath: string) => Promise<ZipFileInfo[]>
  mergeZips: (options: MergeOptions) => Promise<MergeResult>
  selectFolder: () => Promise<string | null>
  onMergeProgress: (callback: (progress: MergeProgress) => void) => () => void
}

declare global {
  interface Window {
    electronAPI: ElectronAPI
  }
}
