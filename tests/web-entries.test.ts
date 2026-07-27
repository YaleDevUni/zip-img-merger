import { describe, it, expect } from 'vitest'
import { BlobReader, ZipReader, type Entry } from '@zip.js/zip.js'
import JSZip from 'jszip'
import { compareEntryNames, isJunkEntry } from '../src/lib/sort'

/**
 * 웹 어댑터(src/platform/web.ts)는 zip.js가 돌려주는 entry.filename에
 * isJunkEntry를 적용한다. 여기서는 zip.js가 실제로 어떤 형태의 이름을
 * 주는지 확인해, 필터가 Electron 쪽(JSZip)과 같게 동작하는지 검증한다.
 */
async function readWithZipJs(entries: Record<string, string>): Promise<Entry[]> {
  const zip = new JSZip()
  for (const [name, content] of Object.entries(entries)) zip.file(name, content)
  const buffer = await zip.generateAsync({ type: 'uint8array' })

  const reader = new ZipReader(new BlobReader(new Blob([buffer])))
  const all = await reader.getEntries()
  await reader.close()
  return all
}

/** web.ts의 sortedEntries와 동일한 규칙 */
function mergeable(entries: Entry[]): string[] {
  return entries
    .filter(e => !e.directory && !isJunkEntry(e.filename))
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
