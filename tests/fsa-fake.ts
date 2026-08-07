import JSZip from 'jszip'

/**
 * File System Access API의 최소 가짜 구현.
 *
 * 웹 어댑터는 이제 폴더 하나가 아니라 ZIP마다 핸들을 들고 다닌다.
 * 그 동작(여러 폴더 혼합, 중복 판정, 원본 삭제 경로)을 검증하려면
 * 핸들의 정체성(isSameEntry)과 쓰기 스트림이 필요하다.
 */

export class FakeFileHandle {
  readonly kind = 'file'
  removed = false
  /** createWritable로 쓰인 내용 */
  written: Uint8Array | null = null

  constructor(
    public name: string,
    public bytes: Uint8Array,
    public parent: FakeDirectoryHandle | null = null,
    public lastModified = 0
  ) {}

  async getFile(): Promise<File> {
    return new File([this.bytes as BufferSource], this.name, { lastModified: this.lastModified })
  }

  /** 같은 파일인지는 핸들 정체성으로 판단한다 (실제 API와 같은 의미) */
  async isSameEntry(other: unknown): Promise<boolean> {
    return other === this
  }

  async requestPermission(): Promise<PermissionState> {
    return 'granted'
  }

  async remove(): Promise<void> {
    this.removed = true
    this.parent?.files.delete(this.name)
  }

  async createWritable() {
    const chunks: Uint8Array[] = []
    return {
      write: async (chunk: Uint8Array) => { chunks.push(chunk) },
      close: async () => {
        const size = chunks.reduce((n, c) => n + c.length, 0)
        const merged = new Uint8Array(size)
        let offset = 0
        for (const chunk of chunks) {
          merged.set(chunk, offset)
          offset += chunk.length
        }
        this.written = merged
        this.bytes = merged
      },
      abort: async () => { chunks.length = 0 },
    }
  }
}

export class FakeDirectoryHandle {
  readonly kind = 'directory'
  files = new Map<string, FakeFileHandle>()

  constructor(public name: string) {}

  addFile(name: string, bytes: Uint8Array, lastModified = 0): FakeFileHandle {
    const handle = new FakeFileHandle(name, bytes, this, lastModified)
    this.files.set(name, handle)
    return handle
  }

  async *entries(): AsyncIterableIterator<[string, FakeFileHandle]> {
    for (const [name, handle] of this.files) yield [name, handle]
  }

  async getFileHandle(name: string, options?: { create?: boolean }): Promise<FakeFileHandle> {
    const existing = this.files.get(name)
    if (existing) return existing
    if (!options?.create) throw new DOMException(`${name} not found`, 'NotFoundError')
    return this.addFile(name, new Uint8Array())
  }

  async removeEntry(name: string): Promise<void> {
    const handle = this.files.get(name)
    if (!handle) throw new DOMException(`${name} not found`, 'NotFoundError')
    handle.removed = true
    this.files.delete(name)
  }

  async isSameEntry(other: unknown): Promise<boolean> {
    return other === this
  }

  async requestPermission(): Promise<PermissionState> {
    return 'granted'
  }
}

/** 항목 이름 → 내용으로 진짜 ZIP 바이트를 만든다 */
export async function makeZip(entries: Record<string, string>): Promise<Uint8Array> {
  const zip = new JSZip()
  for (const [name, content] of Object.entries(entries)) zip.file(name, content)
  return new Uint8Array(await zip.generateAsync({ type: 'arraybuffer' }))
}

/** 드롭 이벤트 흉내 — 어댑터는 items[].getAsFileSystemHandle만 본다 */
export function dropEventOf(...handles: unknown[]): DragEvent {
  return {
    dataTransfer: {
      items: handles.map(handle => ({
        getAsFileSystemHandle: async () => handle,
      })),
    },
  } as unknown as DragEvent
}
