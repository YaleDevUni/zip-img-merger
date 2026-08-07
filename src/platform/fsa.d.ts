// File System Access API 중 TypeScript 표준 lib.dom에 아직 없는 부분만 보강한다.
// 참고: https://developer.mozilla.org/en-US/docs/Web/API/File_System_API
export {}

interface FileSystemPermissionDescriptor {
  mode?: 'read' | 'readwrite'
}

declare global {
  interface FileSystemHandle {
    queryPermission?(descriptor?: FileSystemPermissionDescriptor): Promise<PermissionState>
    requestPermission?(descriptor?: FileSystemPermissionDescriptor): Promise<PermissionState>
    /**
     * 부모 디렉터리 핸들 없이 자기 자신을 지운다 (Chrome 110+).
     * 파일 선택기로 고른 ZIP은 부모 폴더를 알 수 없어 이 경로로만 지울 수 있다.
     */
    remove?(options?: { recursive?: boolean }): Promise<void>
  }

  interface FileSystemDirectoryHandle {
    entries(): AsyncIterableIterator<[string, FileSystemHandle]>
    values(): AsyncIterableIterator<FileSystemHandle>
    keys(): AsyncIterableIterator<string>
  }

  interface DataTransferItem {
    getAsFileSystemHandle?(): Promise<FileSystemHandle | null>
  }

  interface Window {
    showDirectoryPicker?(options?: {
      id?: string
      mode?: 'read' | 'readwrite'
      startIn?: string | FileSystemHandle
    }): Promise<FileSystemDirectoryHandle>

    showOpenFilePicker?(options?: {
      id?: string
      multiple?: boolean
      excludeAcceptAllOption?: boolean
      startIn?: string | FileSystemHandle
      types?: { description?: string; accept: Record<string, string[]> }[]
    }): Promise<FileSystemFileHandle[]>
  }
}
