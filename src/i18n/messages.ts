export const LANGUAGES = ['ko', 'en'] as const
export type Lang = typeof LANGUAGES[number]

export const LANGUAGE_LABELS: Record<Lang, string> = {
  ko: '한국어',
  en: 'English',
}

/**
 * 값이 함수면 인자를 받는 메시지다.
 * `ko`의 형태가 곧 Messages 타입이 되므로, 키가 빠지거나 시그니처가 다르면
 * `en` 쪽에서 타입 오류가 난다. (`as const`를 쓰면 안 된다 — 값까지 리터럴로 굳어버린다)
 */
const ko = {
  appTitle: 'ZIP Image Merger',
  appSubtitle: '파일명 끝 숫자 순서로 ZIP 파일들을 하나로 병합합니다',

  thumbSize: '썸네일 크기',
  language: '언어',

  dropPlaceholder: '폴더를 드래그하거나 경로를 입력하세요',
  dropPlaceholderWeb: '폴더나 ZIP 파일을 드래그하세요',
  browse: '탐색',
  confirm: '확인',
  selectFolder: '폴더 선택',
  addFolder: '폴더 추가',
  addZipFiles: 'ZIP 파일 추가',
  addMoreHint: '서로 다른 폴더의 ZIP도 계속 추가할 수 있습니다',

  scanning: 'ZIP 파일 스캔 중...',
  noZipsFound: '읽을 수 있는 ZIP 파일을 찾지 못했습니다.',
  skippedZips: (count: number, names: string) =>
    `열 수 없어 제외된 ZIP ${count}개: ${names}`,
  duplicateZips: (count: number, names: string) =>
    `이미 목록에 있어 건너뛴 ZIP ${count}개: ${names}`,

  foundZips: (count: number) => `병합할 ZIP 파일 (${count}개)`,
  totalFilesHint: (count: number) => `총 ${count}개 파일 · 드래그로 순서 변경 가능`,
  fileCount: (count: number) => `${count}개`,
  removeFromList: '목록에서 제거',
  sortList: '자동 정렬',
  sortListHint: '파일명 끝 숫자 순으로 목록 전체를 다시 정렬합니다',
  clearList: '목록 비우기',
  originPicked: '직접 고른 파일',

  outputPathPlaceholder: '아웃풋 경로 (폴더 드래그 가능)',
  outputFolderPlaceholder: '아웃풋 폴더',
  outputFileNamePlaceholder: '파일명.zip',
  // 휴지통으로 보낼 수 있는 환경(Electron)
  deleteOriginalsTrash: '병합 후 원본 ZIP 휴지통으로 이동',
  deleteWarnTitleTrash: '원본 ZIP을 휴지통으로 보냅니다',
  deleteWarnBodyTrash: (count: number) =>
    `병합이 끝나면 원본 ZIP ${count}개가 휴지통으로 이동합니다. 잘못됐다면 휴지통에서 되돌릴 수 있습니다.`,

  // 휴지통이 없는 환경(브라우저)
  deleteOriginals: '병합 후 원본 ZIP 삭제',
  deleteWarnTitle: '원본 ZIP을 영구 삭제합니다',
  deleteWarnBody: (count: number) =>
    `병합이 끝나면 원본 ZIP ${count}개가 디스크에서 지워집니다. 브라우저는 휴지통으로 보낼 수 없어 되돌릴 수 없습니다.`,

  deleteWarnNote: '병합 결과물이 완전히 저장된 뒤에만 정리합니다.',
  deleteWarnConfirm: '켜기',
  cancel: '취소',

  mergeButton: (count: number) => `ZIP ${count}개 병합하기`,
  merging: '병합 중...',
  preparingMerge: '병합 준비 중...',
  processing: (name: string) => `처리 중: ${name}`,
  progressCounts: (zip: number, zips: number, files: string, totalFiles: string) =>
    `ZIP ${zip}/${zips} · 파일 ${files}/${totalFiles}`,
  progressIdle: (zips: number) => `ZIP 0/${zips}`,

  mergeDone: '병합 완료',
  mergeDoneCount: (count: number) => `총 ${count}개 파일`,
  deleteFailed: (count: number, names: string) =>
    `원본 ${count}개를 삭제하지 못했습니다: ${names}`,
  startOver: '처음으로',

  errorTitle: '오류 발생',
  retry: '다시 시도',

  errNoFiles: '병합할 ZIP 파일이 없습니다.',
  errNoOutputFolder: '아웃풋 폴더를 지정하세요.',
  errOutputNotFound: (detail: string) => `아웃풋 폴더를 찾을 수 없습니다: ${detail}`,
  errOutputCollision: (detail: string) =>
    `아웃풋 파일이 원본 ZIP과 동일합니다 (${detail}). 다른 파일명이나 폴더를 지정하세요.`,
  errPermissionDenied: '폴더에 쓸 권한이 없습니다. 폴더를 다시 선택하고 권한을 허용하세요.',
  errFolderExpired: '폴더 접근 권한이 만료되었습니다. 폴더를 다시 선택하세요.',
  errUnknown: (detail: string) => `예기치 못한 오류: ${detail}`,

  unsupportedTitle: '이 브라우저에서는 사용할 수 없습니다',
  unsupportedBody:
    '이 앱은 로컬 폴더를 직접 읽고 쓰기 위해 File System Access API를 사용합니다. 현재 Chrome, Edge, Opera 등 Chromium 기반 브라우저에서만 지원됩니다. Safari와 Firefox는 이 API를 지원하지 않습니다.',
  unsupportedHint: 'Chrome이나 Edge로 열어주세요. 또는 데스크탑 앱 버전을 사용하실 수 있습니다.',
}

type Messages = typeof ko

const en: Messages = {
  appTitle: 'ZIP Image Merger',
  appSubtitle: 'Merge ZIP files into one, ordered by the number at the end of each filename',

  thumbSize: 'Thumbnail size',
  language: 'Language',

  dropPlaceholder: 'Drag a folder here, or type an absolute path',
  dropPlaceholderWeb: 'Drag folders or ZIP files here',
  browse: 'Browse',
  confirm: 'Go',
  selectFolder: 'Choose folder',
  addFolder: 'Add folder',
  addZipFiles: 'Add ZIP files',
  addMoreHint: 'Keep adding — ZIPs from different folders are welcome',

  scanning: 'Scanning for ZIP files…',
  noZipsFound: 'No readable ZIP files were found.',
  skippedZips: (count: number, names: string) =>
    `${count} ZIP file${count === 1 ? '' : 's'} skipped (could not be opened): ${names}`,
  duplicateZips: (count: number, names: string) =>
    `${count} ZIP file${count === 1 ? '' : 's'} already in the list, skipped: ${names}`,

  foundZips: (count: number) => `ZIP files to merge (${count})`,
  totalFilesHint: (count: number) => `${count} files total · drag rows to reorder`,
  fileCount: (count: number) => `${count} files`,
  removeFromList: 'Remove from list',
  sortList: 'Auto-sort',
  sortListHint: 'Re-sort the whole list by the number at the end of each filename',
  clearList: 'Clear list',
  originPicked: 'Picked file',

  outputPathPlaceholder: 'Output path (drop a folder here)',
  outputFolderPlaceholder: 'Output folder',
  outputFileNamePlaceholder: 'filename.zip',
  // 휴지통으로 보낼 수 있는 환경(Electron)
  deleteOriginalsTrash: 'Move original ZIPs to the Trash after merging',
  deleteWarnTitleTrash: 'This moves your original ZIPs to the Trash',
  deleteWarnBodyTrash: (count: number) =>
    `Once the merge finishes, ${count} original ZIP file${count === 1 ? '' : 's'} will be moved to the Trash. You can restore them from there if something looks wrong.`,

  // 휴지통이 없는 환경(브라우저)
  deleteOriginals: 'Delete original ZIPs after merging',
  deleteWarnTitle: 'This permanently deletes your original ZIPs',
  deleteWarnBody: (count: number) =>
    `Once the merge finishes, ${count} original ZIP file${count === 1 ? '' : 's'} will be erased from disk. Browsers cannot move files to the Trash, so this cannot be undone.`,

  deleteWarnNote: 'Originals are only removed after the merged file is fully written.',
  deleteWarnConfirm: 'Turn it on',
  cancel: 'Cancel',

  mergeButton: (count: number) => `Merge ${count} ZIP file${count === 1 ? '' : 's'}`,
  merging: 'Merging…',
  preparingMerge: 'Preparing…',
  processing: (name: string) => `Processing: ${name}`,
  progressCounts: (zip: number, zips: number, files: string, totalFiles: string) =>
    `ZIP ${zip}/${zips} · files ${files}/${totalFiles}`,
  progressIdle: (zips: number) => `ZIP 0/${zips}`,

  mergeDone: 'Merge complete',
  mergeDoneCount: (count: number) => `${count} files total`,
  deleteFailed: (count: number, names: string) =>
    `Could not delete ${count} original${count === 1 ? '' : 's'}: ${names}`,
  startOver: 'Start over',

  errorTitle: 'Something went wrong',
  retry: 'Try again',

  errNoFiles: 'There are no ZIP files to merge.',
  errNoOutputFolder: 'Choose an output folder.',
  errOutputNotFound: (detail: string) => `Output folder not found: ${detail}`,
  errOutputCollision: (detail: string) =>
    `The output file is the same as a source ZIP (${detail}). Pick a different name or folder.`,
  errPermissionDenied:
    'No write permission for that folder. Select the folder again and allow access.',
  errFolderExpired: 'Folder access expired. Please select the folder again.',
  errUnknown: (detail: string) => `Unexpected error: ${detail}`,

  unsupportedTitle: 'This browser is not supported',
  unsupportedBody:
    'This app uses the File System Access API to read and write local folders directly. It is currently supported only in Chromium-based browsers such as Chrome, Edge, and Opera. Safari and Firefox do not implement it.',
  unsupportedHint: 'Please open this page in Chrome or Edge, or use the desktop app instead.',
}

export const MESSAGES: Record<Lang, Messages> = { ko, en }
export type { Messages }
