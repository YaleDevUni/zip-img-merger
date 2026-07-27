import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import fs from 'fs'
import os from 'os'
import path from 'path'
import JSZip from 'jszip'
import { mergeZips, resolveOutputFilePath, type ProgressSink } from '../electron/ipc/merge-zips'
import { scanFolder } from '../electron/ipc/scan-folder'
import type { MergeProgress, ZipFileInfo } from '../src/types/index'

let dir: string

beforeEach(async () => {
  dir = await fs.promises.mkdtemp(path.join(os.tmpdir(), 'zim-test-'))
})

afterEach(async () => {
  await fs.promises.rm(dir, { recursive: true, force: true })
})

/** 주어진 이름의 항목을 담은 ZIP을 만들고 ZipFileInfo를 돌려준다 */
async function makeZip(name: string, entries: Record<string, string>): Promise<ZipFileInfo> {
  const zip = new JSZip()
  for (const [entryName, content] of Object.entries(entries)) {
    zip.file(entryName, content)
  }
  const buffer = await zip.generateAsync({ type: 'nodebuffer' })
  const filePath = path.join(dir, name)
  await fs.promises.writeFile(filePath, buffer)
  return {
    name,
    path: filePath,
    trailingNumber: -1,
    fileCount: Object.keys(entries).length,
  }
}

async function readOutput(file: string) {
  const zip = await JSZip.loadAsync(await fs.promises.readFile(file))
  const entries = Object.values(zip.files).filter(f => !f.dir)
  const contents: Record<string, string> = {}
  for (const entry of entries) {
    contents[entry.name] = await entry.async('string')
  }
  return contents
}

/**
 * 실제 앱은 shell.trashItem(휴지통)을 주입한다.
 * 테스트는 electron을 띄울 수 없으므로 영구 삭제로 대신한다 —
 * 검증 대상은 "언제, 무엇을 치우는가"이지 치우는 방법이 아니다.
 */
const unlinkFile = (filePath: string) => fs.promises.unlink(filePath)

function collectingSink() {
  const events: MergeProgress[] = []
  const sink: ProgressSink = { send: (_channel, progress) => { events.push(progress) } }
  return { sink, events }
}

describe('resolveOutputFilePath', () => {
  it('.zip 확장자를 붙여준다', () => {
    expect(resolveOutputFilePath('/out', 'a')).toBe(path.join('/out', 'a.zip'))
    expect(resolveOutputFilePath('/out', 'a.zip')).toBe(path.join('/out', 'a.zip'))
    expect(resolveOutputFilePath('/out', 'a.ZIP')).toBe(path.join('/out', 'a.ZIP'))
  })

  it('빈 이름은 기본값으로 대체한다', () => {
    expect(resolveOutputFilePath('/out', '   ')).toBe(path.join('/out', 'merged.zip'))
  })

  it('경로 이탈을 막는다', () => {
    expect(resolveOutputFilePath('/out', '../escaped.zip')).toBe(path.join('/out', '.._escaped.zip'))
    expect(resolveOutputFilePath('/out', 'sub/name.zip')).toBe(path.join('/out', 'sub_name.zip'))
  })
})

describe('mergeZips', () => {
  it('ZIP 순서와 내부 파일명 순서대로 연번을 부여한다', async () => {
    const zips = [
      await makeZip('v_1.zip', { '2.jpg': 'a2', '10.jpg': 'a10', '1.jpg': 'a1' }),
      await makeZip('v_2.zip', { 'p1.png': 'b1', 'p2.png': 'b2' }),
    ]
    const { sink } = collectingSink()

    const result = await mergeZips(sink, {
      folderPath: dir,
      zipFiles: zips,
      deleteOriginals: false,
      outputPath: dir,
      outputFileName: 'out.zip',
    }, unlinkFile)

    expect(result.success).toBe(true)
    expect(result.totalFiles).toBe(5)

    const contents = await readOutput(result.outputFile)
    expect(contents).toEqual({
      '00001.jpg': 'a1',
      '00002.jpg': 'a2',
      '00003.jpg': 'a10',
      '00004.png': 'b1',
      '00005.png': 'b2',
    })
  })

  it('원본 삭제 옵션이 켜지면 병합 후 원본을 지운다', async () => {
    const zips = [
      await makeZip('v_1.zip', { '1.jpg': 'a' }),
      await makeZip('v_2.zip', { '1.jpg': 'b' }),
    ]
    const { sink } = collectingSink()

    const result = await mergeZips(sink, {
      folderPath: dir,
      zipFiles: zips,
      deleteOriginals: true,
      outputPath: dir,
      outputFileName: 'out.zip',
    }, unlinkFile)

    expect(result.success).toBe(true)
    expect(fs.existsSync(zips[0].path)).toBe(false)
    expect(fs.existsSync(zips[1].path)).toBe(false)
    expect(fs.existsSync(result.outputFile)).toBe(true)
  })

  it('원본을 직접 지우지 않고 주입받은 방법으로만 치운다', async () => {
    const zips = [
      await makeZip('v_1.zip', { '1.jpg': 'a' }),
      await makeZip('v_2.zip', { '1.jpg': 'b' }),
    ]
    // 실제 앱이 넘기는 shell.trashItem 자리 — 호출만 기록하고 지우지 않는다
    const dispose = vi.fn(async (_filePath: string) => {})

    const result = await mergeZips(collectingSink().sink, {
      folderPath: dir,
      zipFiles: zips,
      deleteOriginals: true,
      outputPath: dir,
      outputFileName: 'out.zip',
    }, dispose)

    expect(result.success).toBe(true)
    expect(dispose.mock.calls.map(c => c[0])).toEqual([zips[0].path, zips[1].path])
    // 주입한 함수가 지우지 않았으니 원본이 그대로 있어야 한다 (unlink 직접 호출 없음)
    expect(fs.existsSync(zips[0].path)).toBe(true)
    expect(fs.existsSync(zips[1].path)).toBe(true)
  })

  it('치우기에 실패한 원본을 결과에 알린다', async () => {
    const zips = [
      await makeZip('v_1.zip', { '1.jpg': 'a' }),
      await makeZip('v_2.zip', { '1.jpg': 'b' }),
    ]
    const dispose = vi.fn(async (filePath: string) => {
      if (filePath === zips[1].path) throw new Error('locked')
    })

    const result = await mergeZips(collectingSink().sink, {
      folderPath: dir,
      zipFiles: zips,
      deleteOriginals: true,
      outputPath: dir,
      outputFileName: 'out.zip',
    }, dispose)

    expect(result.success).toBe(true)
    expect(result.deleteFailed).toEqual(['v_2.zip'])
  })

  it('아웃풋이 원본과 같으면 거부한다 (결과물이 삭제되는 것을 막는다)', async () => {
    const zips = [
      await makeZip('v_1.zip', { '1.jpg': 'a' }),
      await makeZip('v_2.zip', { '1.jpg': 'b' }),
    ]

    const result = await mergeZips(collectingSink().sink, {
      folderPath: dir,
      zipFiles: zips,
      deleteOriginals: true,
      outputPath: dir,
      outputFileName: 'v_1.zip',
    }, unlinkFile)

    expect(result.success).toBe(false)
    expect(result.errorCode).toBe('output-collision')
    expect(result.errorDetail).toBe('v_1.zip')
    // 원본이 손상되거나 사라지지 않았다
    expect(fs.existsSync(zips[0].path)).toBe(true)
    expect(await readOutput(zips[0].path)).toEqual({ '1.jpg': 'a' })
  })

  it('아웃풋 폴더가 없으면 실패한다', async () => {
    const zips = [await makeZip('v_1.zip', { '1.jpg': 'a' })]

    const result = await mergeZips(collectingSink().sink, {
      folderPath: dir,
      zipFiles: zips,
      deleteOriginals: false,
      outputPath: path.join(dir, 'nope'),
      outputFileName: 'out.zip',
    }, unlinkFile)

    expect(result.success).toBe(false)
    expect(result.errorCode).toBe('output-not-found')
  })

  it('빈 목록은 실패한다', async () => {
    const result = await mergeZips(collectingSink().sink, {
      folderPath: dir,
      zipFiles: [],
      deleteOriginals: false,
      outputPath: dir,
      outputFileName: 'out.zip',
    }, unlinkFile)
    expect(result.success).toBe(false)
  })

  it('진행 상황을 파일 단위로 보고하고 마지막에 전체를 채운다', async () => {
    const zips = [
      await makeZip('v_1.zip', { '1.jpg': 'a', '2.jpg': 'b' }),
      await makeZip('v_2.zip', { '1.jpg': 'c' }),
    ]
    const { sink, events } = collectingSink()

    await mergeZips(sink, {
      folderPath: dir,
      zipFiles: zips,
      deleteOriginals: false,
      outputPath: dir,
      outputFileName: 'out.zip',
    }, unlinkFile)

    expect(events.length).toBeGreaterThan(0)
    expect(events.every(e => e.totalZips === 2 && e.totalFiles === 3)).toBe(true)
    const last = events[events.length - 1]
    expect(last.filesWritten).toBe(3)
    expect(last.currentZip).toBe(2)
  })

  it('내용이 없는 ZIP이 섞여도 멈추지 않는다', async () => {
    const zips = [
      await makeZip('v_1.zip', {}),
      await makeZip('v_2.zip', { '1.jpg': 'a' }),
    ]

    const result = await mergeZips(collectingSink().sink, {
      folderPath: dir,
      zipFiles: zips,
      deleteOriginals: false,
      outputPath: dir,
      outputFileName: 'out.zip',
    }, unlinkFile)

    expect(result.success).toBe(true)
    expect(await readOutput(result.outputFile)).toEqual({ '00001.jpg': 'a' })
  })

  it('OS 메타데이터를 페이지로 세지 않는다', async () => {
    await makeZip('v_1.zip', {
      '1.jpg': 'a1',
      '._1.jpg': 'applesingle-junk',
      '__MACOSX/._1.jpg': 'junk',
      '.DS_Store': 'junk',
      '2.jpg': 'a2',
    })
    await makeZip('v_2.zip', { '1.jpg': 'b1', 'Thumbs.db': 'junk' })

    // fileCount를 실제 스캔값으로 맞춘다
    const scan = await scanFolder(dir)

    const result = await mergeZips(collectingSink().sink, {
      folderPath: dir,
      zipFiles: scan.files,
      deleteOriginals: false,
      outputPath: dir,
      outputFileName: 'out.zip',
    }, unlinkFile)

    expect(scan.files.map(f => f.fileCount)).toEqual([2, 1])
    expect(result.totalFiles).toBe(3)
    expect(await readOutput(result.outputFile)).toEqual({
      '00001.jpg': 'a1',
      '00002.jpg': 'a2',
      '00003.jpg': 'b1',
    })
  })

  it('스캔 결과를 그대로 병합에 넘길 수 있다', async () => {
    await makeZip('v_10.zip', { 'a.jpg': 'x' })
    await makeZip('v_2.zip', { 'a.jpg': 'y' })

    const scan = await scanFolder(dir)
    expect(scan.files.map(f => f.name)).toEqual(['v_2.zip', 'v_10.zip'])
    expect(scan.skipped).toEqual([])

    const result = await mergeZips(collectingSink().sink, {
      folderPath: dir,
      zipFiles: scan.files,
      deleteOriginals: false,
      outputPath: dir,
      outputFileName: 'out.zip',
    }, unlinkFile)

    expect(await readOutput(result.outputFile)).toEqual({
      '00001.jpg': 'y',
      '00002.jpg': 'x',
    })
  })
})

describe('scanFolder', () => {
  it('읽을 수 없는 ZIP을 skipped로 알린다', async () => {
    await makeZip('good_1.zip', { 'a.jpg': 'x' })
    await fs.promises.writeFile(path.join(dir, 'broken_2.zip'), 'not a zip at all')

    const scan = await scanFolder(dir)

    expect(scan.files.map(f => f.name)).toEqual(['good_1.zip'])
    expect(scan.skipped).toEqual(['broken_2.zip'])
  })

  it('ZIP 파일 자체의 리소스 포크는 목록에도 skipped에도 넣지 않는다', async () => {
    await makeZip('manga_1.zip', { '1.jpg': 'a' })
    await makeZip('manga_2.zip', { '1.jpg': 'b' })
    // macOS가 ZIP 옆에 만드는 AppleDouble — 확장자가 .zip이라 ZIP처럼 보인다
    await fs.promises.writeFile(path.join(dir, '._manga_1.zip'), 'AppleDouble junk')
    await fs.promises.writeFile(path.join(dir, '._manga_2.zip'), 'AppleDouble junk')
    await fs.promises.writeFile(path.join(dir, '.DS_Store'), 'junk')

    const scan = await scanFolder(dir)

    expect(scan.files.map(f => f.name)).toEqual(['manga_1.zip', 'manga_2.zip'])
    expect(scan.skipped).toEqual([])
  })

  it('없는 폴더는 빈 결과를 돌려준다', async () => {
    const scan = await scanFolder(path.join(dir, 'nope'))
    expect(scan).toEqual({ files: [], skipped: [] })
  })
})
