import { describe, it, expect } from 'vitest'
import {
  deriveOutputFileName,
  extname,
  isJunkEntry,
  normalizeOutputFileName,
  parseAnyNumber,
  parseTrailingNumber,
  sequentialName,
  sortZipFiles,
  zipBaseName,
  type SortableZip,
} from '../src/lib/sort'
import type { ZipFileInfo } from '../src/types/index'

function zip(name: string, mtimeMs = 0): SortableZip {
  return {
    info: {
      name,
      path: `/tmp/${name}`,
      trailingNumber: parseTrailingNumber(zipBaseName(name)) ?? -1,
      fileCount: 1,
    },
    mtimeMs,
  }
}

const names = (files: ZipFileInfo[]) => files.map(f => f.name)

describe('zipBaseName', () => {
  it('확장자를 대소문자 구분 없이 떼어낸다', () => {
    expect(zipBaseName('vol_01.zip')).toBe('vol_01')
    expect(zipBaseName('vol_01.ZIP')).toBe('vol_01')
    expect(zipBaseName('a.zip.zip')).toBe('a.zip')
  })
})

describe('parseTrailingNumber', () => {
  it('파일명 끝 숫자를 읽는다', () => {
    expect(parseTrailingNumber('vol_001')).toBe(1)
    expect(parseTrailingNumber('만화 12')).toBe(12)
    expect(parseTrailingNumber('ch2_part10')).toBe(10)
  })

  it('끝이 숫자가 아니면 null', () => {
    expect(parseTrailingNumber('extra')).toBeNull()
    expect(parseTrailingNumber('01_intro')).toBeNull()
  })
})

describe('parseAnyNumber', () => {
  it('파일명 안의 첫 숫자를 읽는다', () => {
    expect(parseAnyNumber('01_intro')).toBe(1)
    expect(parseAnyNumber('ch2_part10')).toBe(2)
  })

  it('숫자가 없으면 null', () => {
    expect(parseAnyNumber('prologue')).toBeNull()
  })
})

describe('sortZipFiles', () => {
  it('1순위: 끝 숫자로 정렬한다 (사전순이 아니라 숫자순)', () => {
    const input = [zip('v_2.zip'), zip('v_10.zip'), zip('v_1.zip')]
    expect(names(sortZipFiles(input))).toEqual(['v_1.zip', 'v_2.zip', 'v_10.zip'])
  })

  it('0으로 채운 숫자와 섞여도 숫자 값으로 정렬한다', () => {
    const input = [zip('v_010.zip'), zip('v_9.zip')]
    expect(names(sortZipFiles(input))).toEqual(['v_9.zip', 'v_010.zip'])
  })

  it('2순위: 끝 숫자가 없는 파일이 있으면 파일명 안의 숫자로 정렬한다', () => {
    const input = [zip('03_c.zip'), zip('01_a.zip'), zip('02_b.zip')]
    expect(names(sortZipFiles(input))).toEqual(['01_a.zip', '02_b.zip', '03_c.zip'])
  })

  it('3순위: 숫자가 전혀 없는 파일이 섞이면 수정일 순으로 정렬한다', () => {
    const input = [zip('b.zip', 300), zip('intro_1.zip', 100), zip('a.zip', 200)]
    expect(names(sortZipFiles(input))).toEqual(['intro_1.zip', 'a.zip', 'b.zip'])
  })

  it('대문자 확장자도 끝 숫자를 인식한다', () => {
    const input = [zip('V_2.ZIP'), zip('V_1.ZIP')]
    expect(names(sortZipFiles(input))).toEqual(['V_1.ZIP', 'V_2.ZIP'])
  })

  it('원본 배열을 변경하지 않는다', () => {
    const input = [zip('v_2.zip'), zip('v_1.zip')]
    sortZipFiles(input)
    expect(names(input.map(e => e.info))).toEqual(['v_2.zip', 'v_1.zip'])
  })
})

describe('deriveOutputFileName', () => {
  it('첫 ZIP 이름에서 끝 숫자와 구분자를 뗀다', () => {
    const make = (name: string): ZipFileInfo =>
      ({ name, path: '', trailingNumber: -1, fileCount: 0 })

    expect(deriveOutputFileName([make('manga_001.zip')])).toBe('manga_merged.zip')
    expect(deriveOutputFileName([make('만화 12.zip')])).toBe('만화_merged.zip')
    expect(deriveOutputFileName([make('series-3.ZIP')])).toBe('series_merged.zip')
  })

  it('파일이 없으면 기본 이름', () => {
    expect(deriveOutputFileName([])).toBe('merged.zip')
  })
})

describe('normalizeOutputFileName', () => {
  it('.zip 확장자를 붙이고 빈 값을 대체한다', () => {
    expect(normalizeOutputFileName('a')).toBe('a.zip')
    expect(normalizeOutputFileName('a.zip')).toBe('a.zip')
    expect(normalizeOutputFileName('a.ZIP')).toBe('a.ZIP')
    expect(normalizeOutputFileName('   ')).toBe('merged.zip')
  })

  it('경로 구분자를 제거해 폴더 이탈을 막는다', () => {
    expect(normalizeOutputFileName('../escaped.zip')).toBe('.._escaped.zip')
    expect(normalizeOutputFileName('a/b.zip')).toBe('a_b.zip')
    expect(normalizeOutputFileName('a\\b.zip')).toBe('a_b.zip')
  })
})

describe('isJunkEntry', () => {
  it('AppleDouble 리소스 포크를 걸러낸다', () => {
    expect(isJunkEntry('._cover.jpg')).toBe(true)
    expect(isJunkEntry('sub/._001.png')).toBe(true)
  })

  it('__MACOSX 아래를 통째로 걸러낸다', () => {
    expect(isJunkEntry('__MACOSX/._001.jpg')).toBe(true)
    expect(isJunkEntry('__MACOSX/vol1/001.jpg')).toBe(true)
    expect(isJunkEntry('vol1/__MACOSX/001.jpg')).toBe(true)
  })

  it('알려진 OS 메타데이터 파일을 걸러낸다', () => {
    expect(isJunkEntry('.DS_Store')).toBe(true)
    expect(isJunkEntry('sub/.ds_store')).toBe(true)
    expect(isJunkEntry('Thumbs.db')).toBe(true)
    expect(isJunkEntry('desktop.ini')).toBe(true)
  })

  it('정상 페이지는 남긴다', () => {
    expect(isJunkEntry('001.jpg')).toBe(false)
    expect(isJunkEntry('vol1/002.png')).toBe(false)
    // 이름에 우연히 밑줄이나 점이 들어간 경우까지 지우면 안 된다
    expect(isJunkEntry('_001.jpg')).toBe(false)
    expect(isJunkEntry('a._b.jpg')).toBe(false)
    expect(isJunkEntry('MACOSX/001.jpg')).toBe(false)
    expect(isJunkEntry('thumbs.db.jpg')).toBe(false)
  })
})

describe('extname / sequentialName', () => {
  it('확장자를 대소문자 그대로 뽑는다', () => {
    expect(extname('a.JPG')).toBe('.JPG')
    expect(extname('dir/a.png')).toBe('.png')
    expect(extname('noext')).toBe('')
    expect(extname('.hidden')).toBe('')
  })

  it('5자리 연번을 붙인다', () => {
    expect(sequentialName(1, 'x.jpg')).toBe('00001.jpg')
    expect(sequentialName(12345, 'x.png')).toBe('12345.png')
    expect(sequentialName(7, 'noext')).toBe('00007')
  })
})
