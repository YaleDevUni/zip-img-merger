import { describe, it, expect, beforeEach, beforeAll } from 'vitest'
import { BlobReader, TextWriter, ZipReader } from '@zip.js/zip.js'
import { webPlatform } from '../src/platform/web'
import { FakeDirectoryHandle, FakeFileHandle, dropEventOf, makeZip } from './fsa-fake'
import type { ZipFileInfo } from '../src/types/index'

/**
 * 웹 어댑터의 다중 출처 동작.
 * 서로 다른 폴더의 ZIP과 개별로 고른 ZIP을 한 목록에 담아 병합할 수 있어야 한다.
 */

beforeAll(() => {
  // 썸네일 생성 경로가 object URL을 쓴다 — Node에는 없을 수 있어 대체한다
  const urls = URL as unknown as Record<string, unknown>
  urls.createObjectURL ??= () => 'blob:fake'
  urls.revokeObjectURL ??= () => {}
})

/** 담아둔 항목이 다음 테스트로 새지 않게 한다 */
function releaseAll(files: ZipFileInfo[]) {
  webPlatform.release?.(files.map(f => f.path))
}

let folderA: FakeDirectoryHandle
let folderB: FakeDirectoryHandle
let loose: FakeFileHandle
let output: FakeDirectoryHandle

beforeEach(async () => {
  folderA = new FakeDirectoryHandle('A')
  folderA.addFile('vol_1.zip', await makeZip({ '1.jpg': 'a1', '2.jpg': 'a2' }), 100)

  folderB = new FakeDirectoryHandle('B')
  folderB.addFile('vol_2.zip', await makeZip({ '1.jpg': 'b1' }), 200)

  loose = new FakeFileHandle('vol_3.zip', await makeZip({ '1.jpg': 'c1' }), null, 300)

  output = new FakeDirectoryHandle('out')
})

async function dropAll(...handles: unknown[]) {
  return webPlatform.zipsFromDrop!(dropEventOf(...handles))
}

async function entriesOf(bytes: Uint8Array): Promise<Record<string, string>> {
  const reader = new ZipReader(new BlobReader(new Blob([bytes as BufferSource])))
  const result: Record<string, string> = {}
  for (const entry of await reader.getEntries()) {
    if (entry.directory) continue
    result[entry.filename] = await entry.getData!(new TextWriter())
  }
  await reader.close()
  return result
}

describe('여러 출처에서 담기', () => {
  it('폴더와 개별 ZIP 파일을 한 번에 떨어뜨려도 모두 담긴다', async () => {
    const { files, skipped } = await dropAll(folderA, folderB, loose)

    expect(skipped).toEqual([])
    expect(files.map(f => f.name)).toEqual(['vol_1.zip', 'vol_2.zip', 'vol_3.zip'])
    releaseAll(files)
  })

  it('출처를 항목마다 기록한다 (직접 고른 파일은 비워둔다)', async () => {
    const { files } = await dropAll(folderA, folderB, loose)

    expect(files.map(f => f.origin)).toEqual(['A', 'B', undefined])
    releaseAll(files)
  })

  it('ZIP이 아닌 것은 무시한다', async () => {
    const readme = new FakeFileHandle('README.md', new Uint8Array([1, 2]), null)
    // macOS가 ZIP 옆에 만드는 리소스 포크도 ZIP처럼 보이지만 아니다
    const fork = new FakeFileHandle('._vol_9.zip', new Uint8Array([1, 2]), null)

    const { files, skipped } = await dropAll(readme, fork, loose)

    expect(files.map(f => f.name)).toEqual(['vol_3.zip'])
    expect(skipped).toEqual([])
    releaseAll(files)
  })

  it('열 수 없는 ZIP은 skipped로 알린다', async () => {
    const broken = new FakeFileHandle('broken.zip', new Uint8Array([0, 1, 2, 3]), null)

    const { files, skipped } = await dropAll(broken)

    expect(files).toEqual([])
    expect(skipped).toEqual(['broken.zip'])
  })

  it('같은 파일을 다시 담으면 같은 식별자를 돌려준다', async () => {
    const first = await dropAll(loose)
    const second = await dropAll(loose)

    expect(second.files[0].path).toBe(first.files[0].path)
    releaseAll(first.files)
  })

  it('이름이 같아도 다른 폴더의 파일이면 서로 다른 항목이다', async () => {
    const other = new FakeDirectoryHandle('C')
    other.addFile('vol_1.zip', await makeZip({ '1.jpg': 'x' }), 400)

    const { files } = await dropAll(folderA, other)

    expect(files).toHaveLength(2)
    expect(files[0].path).not.toBe(files[1].path)
    releaseAll(files)
  })

  it('드롭된 폴더는 아웃풋 기본값 후보로 함께 돌아온다', async () => {
    const fromFolder = await dropAll(folderA)
    expect(fromFolder.folder?.label).toBe('A')
    releaseAll(fromFolder.files)

    const fromFile = await dropAll(loose)
    expect(fromFile.folder).toBeUndefined()
    releaseAll(fromFile.files)
  })
})

describe('여러 출처 병합', () => {
  it('서로 다른 폴더의 ZIP을 목록 순서대로 이어붙인다', async () => {
    const { files, folder } = await dropAll(folderA, folderB, loose)
    const outputRef = (await dropAll(output)).folder!

    const result = await webPlatform.merge({
      zipFiles: files,
      output: outputRef,
      deleteOriginals: false,
      outputFileName: 'merged.zip',
    })

    expect(result.success).toBe(true)
    expect(result.totalFiles).toBe(4)
    expect(await entriesOf(output.files.get('merged.zip')!.bytes)).toEqual({
      '00001.jpg': 'a1',
      '00002.jpg': 'a2',
      '00003.jpg': 'b1',
      '00004.jpg': 'c1',
    })
    expect(folder?.label).toBe('A')
    releaseAll(files)
  })

  it('원본 삭제는 폴더든 개별 파일이든 모두 처리한다', async () => {
    const { files } = await dropAll(folderA, loose)
    const outputRef = (await dropAll(output)).folder!

    const result = await webPlatform.merge({
      zipFiles: files,
      output: outputRef,
      deleteOriginals: true,
      outputFileName: 'merged.zip',
    })

    expect(result.success).toBe(true)
    expect(result.deleteFailed).toBeUndefined()
    // 폴더에서 온 원본은 부모 폴더에서 지운다
    expect(folderA.files.has('vol_1.zip')).toBe(false)
    // 부모를 모르는 원본은 핸들 자신을 지운다
    expect(loose.removed).toBe(true)
    releaseAll(files)
  })

  it('아웃풋이 원본 중 하나와 같은 파일이면 병합을 거부한다', async () => {
    const { files, folder } = await dropAll(folderA)

    const result = await webPlatform.merge({
      zipFiles: files,
      output: folder!,
      deleteOriginals: true,
      outputFileName: 'vol_1.zip',
    })

    expect(result.success).toBe(false)
    expect(result.errorCode).toBe('output-collision')
    expect(result.errorDetail).toBe('vol_1.zip')
    // 원본이 살아 있어야 한다
    expect(folderA.files.has('vol_1.zip')).toBe(true)
    releaseAll(files)
  })

  it('이름만 같고 다른 폴더에 있는 아웃풋은 충돌이 아니다', async () => {
    const { files } = await dropAll(folderA, folderB)
    const outputRef = (await dropAll(output)).folder!

    const result = await webPlatform.merge({
      zipFiles: files,
      output: outputRef,
      deleteOriginals: false,
      outputFileName: 'vol_1.zip',
    })

    expect(result.success).toBe(true)
    expect(output.files.has('vol_1.zip')).toBe(true)
    releaseAll(files)
  })

  it('목록에서 놓아준 항목은 더 이상 병합할 수 없다', async () => {
    const { files } = await dropAll(folderA)
    const outputRef = (await dropAll(output)).folder!
    releaseAll(files)

    const result = await webPlatform.merge({
      zipFiles: files,
      output: outputRef,
      deleteOriginals: false,
      outputFileName: 'merged.zip',
    })

    expect(result.success).toBe(false)
    expect(result.errorCode).toBe('folder-expired')
  })
})
