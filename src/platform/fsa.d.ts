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
  }
}
