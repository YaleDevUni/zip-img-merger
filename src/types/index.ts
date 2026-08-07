export interface ZipFileInfo {
  name: string
  /** 플랫폼이 파일을 다시 열 때 쓰는 식별자 (Electron: 절대경로, Web: 핸들 토큰) */
  path: string
  trailingNumber: number  // 파일명 끝 숫자, 없으면 -1
  fileCount: number
  thumbnail?: string  // data URL 또는 object URL
  /** 이 ZIP이 어디서 왔는지 (폴더 이름). 파일 선택기로 고른 경우 비어 있다 */
  origin?: string
  /** 수정일. 목록을 다시 정렬할 때 3순위 기준으로 쓴다 */
  mtimeMs?: number
}

export interface ScanResult {
  files: ZipFileInfo[]
  skipped: string[]  // 열지 못해 제외된 ZIP 파일명
}

/** UI에서 번역 가능하도록 오류를 코드로 표현한다 */
export type MergeErrorCode =
  | 'no-files'
  | 'no-output-folder'
  | 'output-not-found'
  | 'output-collision'
  | 'permission-denied'
  | 'folder-expired'
  | 'unknown'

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
  errorCode?: MergeErrorCode
  /** 코드에 딸린 부가 정보 (예: 충돌한 파일명) */
  errorDetail?: string
  /** 예기치 못한 오류의 원문 */
  error?: string
  deleteFailed?: string[]  // 병합은 성공했으나 삭제하지 못한 원본
}

export interface MergeProgress {
  currentZip: number
  totalZips: number
  currentFile: string
  filesWritten: number
  totalFiles: number  // 스캔 시점 기준 추정치
}

export interface ElectronAPI {
  scanFolder: (folderPath: string) => Promise<ScanResult>
  mergeZips: (options: MergeOptions) => Promise<MergeResult>
  selectFolder: () => Promise<string | null>
  getPathForFile: (file: File) => string
  onMergeProgress: (callback: (progress: MergeProgress) => void) => () => void
}

declare global {
  interface Window {
    electronAPI?: ElectronAPI
  }
}
