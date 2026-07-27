import type { MergeProgress, MergeResult, ScanResult, ZipFileInfo } from '../types/index'

/**
 * 폴더를 가리키는 플랫폼 중립 참조.
 * `token`은 플랫폼만 해석하는 불투명 값이다:
 *   - Electron: 절대경로
 *   - Web: 디렉터리 핸들 레지스트리의 키 (브라우저는 실제 경로를 노출하지 않는다)
 */
export interface FolderRef {
  token: string
  /** 사용자에게 보여줄 이름 */
  label: string
}

export interface MergeRequest {
  source: FolderRef
  zipFiles: ZipFileInfo[]
  deleteOriginals: boolean
  output: FolderRef
  outputFileName: string
}

export interface PlatformAPI {
  readonly kind: 'electron' | 'web'

  /** 절대경로를 직접 입력할 수 있는가 (브라우저는 불가) */
  readonly supportsPathInput: boolean

  /**
   * 원본을 휴지통으로 보내는가, 아니면 영구 삭제하는가.
   * Electron은 shell.trashItem을 쓸 수 있지만 File System Access API에는
   * 휴지통 개념이 없어 removeEntry가 곧 영구 삭제다. 경고 문구가 달라진다.
   */
  readonly deletesToTrash: boolean

  /** 이 환경에서 앱을 쓸 수 있는가. false면 `unavailableReason`을 표시한다 */
  readonly available: boolean
  readonly unavailableReason?: 'no-file-system-access'

  pickFolder(mode: 'read' | 'readwrite'): Promise<FolderRef | null>

  /** 드롭된 항목에서 폴더 참조를 얻는다. 폴더가 아니면 null */
  folderFromDrop(event: DragEvent): Promise<FolderRef | null>

  /** 사용자가 타이핑한 경로 (Electron 전용) */
  folderFromPath(path: string): FolderRef | null

  scanFolder(ref: FolderRef): Promise<ScanResult>

  merge(request: MergeRequest): Promise<MergeResult>

  onProgress(callback: (progress: MergeProgress) => void): () => void
}
