import { describe, it, expect } from 'vitest'
import {
  BlobReader,
  TextWriter,
  Uint8ArrayWriter,
  ZipReader,
  ZipWriter,
  type Entry,
  type FileEntry,
} from '@zip.js/zip.js'
import JSZip from 'jszip'
import { compareEntryNames, isJunkEntry, sequentialName } from '../src/lib/sort'

/**
 * 웹 어댑터(src/platform/web.ts)는 zip.js가 돌려주는 entry.filename에
 * isJunkEntry를 적용한다. 여기서는 zip.js가 실제로 어떤 형태의 이름을
 * 주는지 확인해, 필터가 Electron 쪽(JSZip)과 같게 동작하는지 검증한다.
 */
async function readWithZipJs(entries: Record<string, string>): Promise<Entry[]> {
  const zip = new JSZip()
  for (const [name, content] of Object.entries(entries)) zip.file(name, content)
  const buffer = await zip.generateAsync({ type: 'arraybuffer' })

  const reader = new ZipReader(new BlobReader(new Blob([buffer])))
  const all = await reader.getEntries()
  await reader.close()
  return all
}

/** web.ts의 sortedEntries와 동일한 규칙 */
function isMergeable(entry: Entry): entry is FileEntry {
  return !entry.directory && !isJunkEntry(entry.filename)
}

function mergeable(entries: Entry[]): string[] {
  return entries
    .filter(isMergeable)
    .map(e => e.filename)
    .sort(compareEntryNames)
}

describe('web adapter entry filtering', () => {
  it('zip.js는 경로 구분자로 슬래시를 쓴다', async () => {
    const entries = await readWithZipJs({ 'sub/dir/1.png': 'x' })
    expect(entries.some(e => e.filename === 'sub/dir/1.png')).toBe(true)
  })

  it('AppleDouble과 __MACOSX, OS 메타데이터를 제외한다', async () => {
    const entries = await readWithZipJs({
      '1.png': 'a',
      '2.png': 'b',
      '10.png': 'c',
      '._1.png': 'junk',
      '__MACOSX/._1.png': 'junk',
      '__MACOSX/sub/2.png': 'junk',
      '.DS_Store': 'junk',
      'Thumbs.db': 'junk',
    })

    expect(mergeable(entries)).toEqual(['1.png', '2.png', '10.png'])
  })

  it('내용이 전부 메타데이터면 빈 목록이 된다', async () => {
    const entries = await readWithZipJs({ '._1.png': 'junk', '.DS_Store': 'junk' })
    expect(mergeable(entries)).toEqual([])
  })
})

/**
 * web.ts는 소스 항목을 Blob으로 꺼내지 않고 TransformStream으로 출력 ZIP에
 * 직접 흘려보낸다 (Blob 왕복은 항목마다 전체 복사가 한 번 더 생겨 느리다).
 * 여기서 그 방식이 올바른 ZIP을 만드는지 확인한다.
 */
describe('web adapter streaming relay', () => {
  it('항목을 스트림으로 이어붙여도 내용과 순서가 보존된다', async () => {
    const sources: Record<string, string>[] = [
      { '2.jpg': 'a2', '10.jpg': 'a10', '1.jpg': 'a1', '._1.jpg': 'junk' },
      { 'p1.png': 'b1', 'p2.png': 'b2' },
    ]

    const output = new Uint8ArrayWriter()
    const zipWriter = new ZipWriter(output, { level: 0 })

    let index = 1
    for (const source of sources) {
      const entries = await readWithZipJs(source)
      const files = entries
        .filter(isMergeable)
        .sort((a, b) => compareEntryNames(a.filename, b.filename))

      for (const entry of files) {
        const relay = new TransformStream<Uint8Array, Uint8Array>()
        const pump = entry.getData(relay.writable)
        await zipWriter.add(
          sequentialName(index++, entry.filename),
          { readable: relay.readable },
          { level: 0, uncompressedSize: entry.uncompressedSize }
        )
        await pump
      }
    }

    const merged = await zipWriter.close()

    const reader = new ZipReader(new BlobReader(new Blob([merged.buffer as ArrayBuffer])))
    const result: Record<string, string> = {}
    for (const entry of await reader.getEntries()) {
      if (!isMergeable(entry)) continue
      result[entry.filename] = await entry.getData(new TextWriter())
    }
    await reader.close()

    expect(result).toEqual({
      '00001.jpg': 'a1',
      '00002.jpg': 'a2',
      '00003.jpg': 'a10',
      '00004.png': 'b1',
      '00005.png': 'b2',
    })
  })
})
