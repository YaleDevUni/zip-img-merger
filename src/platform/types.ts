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
  /**
   * 마지막으로 스캔한 폴더. 목록은 여러 폴더에서 모을 수 있으므로 원본의
   * 위치를 대표하지 않는다 — 웹 어댑터는 각 ZIP의 핸들을 직접 들고 있어
   * 이 값을 쓰지 않는다. (Electron 어댑터 호환용으로만 남아 있다)
   */
  source?: FolderRef
  zipFiles: ZipFileInfo[]
  deleteOriginals: boolean
  output: FolderRef
  outputFileName: string
}

/** 목록에 더할 ZIP들. 폴더에서 왔다면 그 폴더도 함께 알려준다 */
export interface ZipAddResult extends ScanResult {
  /** 아웃풋 기본값 후보 (드롭·선택된 폴더 중 첫 번째) */
  folder?: FolderRef
}

export interface PlatformAPI {
  readonly kind: 'electron' | 'web'

  /** 절대경로를 직접 입력할 수 있는가 (브라우저는 불가) */
  readonly supportsPathInput: boolean

  /**
   * 폴더뿐 아니라 개별 ZIP 파일도 골라 담을 수 있는가.
   * 웹 전용 — Electron 어댑터는 deprecated라 폴더 단위만 지원한다.
   */
  readonly supportsFilePick: boolean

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

  /** 파일 선택기로 ZIP을 직접 고른다. 취소하면 빈 결과 */
  pickZipFiles?(): Promise<ZipAddResult>

  /**
   * 드롭된 항목들에서 ZIP 목록을 만든다.
   * 폴더와 ZIP 파일을 섞어서, 여러 개를 한 번에 떨어뜨려도 된다.
   */
  zipsFromDrop?(event: DragEvent): Promise<ZipAddResult>

  /**
   * 목록에서 빠진 ZIP이 붙들고 있던 자원(핸들, 썸네일 URL)을 놓아준다.
   * 목록이 계속 쌓이는 구조라 스캔할 때 일괄 정리할 수 없다.
   */
  release?(paths: string[]): void

  merge(request: MergeRequest): Promise<MergeResult>

  onProgress(callback: (progress: MergeProgress) => void): () => void
}
