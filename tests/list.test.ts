import { describe, it, expect } from 'vitest'
import { appendZips, hasMixedOrigins, resortZips } from '../src/lib/list'
import type { ZipFileInfo } from '../src/types/index'

function zip(overrides: Partial<ZipFileInfo> & { path: string }): ZipFileInfo {
  return {
    name: `${overrides.path}.zip`,
    trailingNumber: -1,
    fileCount: 1,
    ...overrides,
  }
}

describe('appendZips', () => {
  it('기존 목록을 지우지 않고 뒤에 붙인다', () => {
    const existing = [zip({ path: 'a' }), zip({ path: 'b' })]
    const { zipFiles, added, duplicates } = appendZips(existing, [zip({ path: 'c' })])

    expect(zipFiles.map(z => z.path)).toEqual(['a', 'b', 'c'])
    expect(added.map(z => z.path)).toEqual(['c'])
    expect(duplicates).toEqual([])
  })

  it('이미 담긴 항목은 걸러내고 이름을 알려준다', () => {
    const existing = [zip({ path: 'a', name: 'vol_1.zip' })]
    const { zipFiles, added, duplicates } = appendZips(existing, [
      zip({ path: 'a', name: 'vol_1.zip' }),
      zip({ path: 'b', name: 'vol_2.zip' }),
    ])

    expect(zipFiles.map(z => z.path)).toEqual(['a', 'b'])
    expect(added.map(z => z.path)).toEqual(['b'])
    expect(duplicates).toEqual(['vol_1.zip'])
  })

  it('같은 배치 안의 중복도 한 번만 담는다', () => {
    const { zipFiles, duplicates } = appendZips([], [zip({ path: 'a' }), zip({ path: 'a' })])

    expect(zipFiles.map(z => z.path)).toEqual(['a'])
    expect(duplicates).toHaveLength(1)
  })

  it('이름이 같아도 다른 파일이면 둘 다 담는다 (폴더가 다른 경우)', () => {
    const existing = [zip({ path: 'zip:1', name: 'vol_1.zip', origin: 'A' })]
    const { zipFiles, duplicates } = appendZips(existing, [
      zip({ path: 'zip:2', name: 'vol_1.zip', origin: 'B' }),
    ])

    expect(zipFiles).toHaveLength(2)
    expect(duplicates).toEqual([])
  })

  it('새로 담긴 게 없으면 목록 참조를 그대로 유지한다', () => {
    const existing = [zip({ path: 'a' })]
    expect(appendZips(existing, [zip({ path: 'a' })]).zipFiles).toBe(existing)
  })
})

describe('resortZips', () => {
  it('여러 폴더에서 섞어 담아도 끝 숫자 순으로 세운다', () => {
    const list = [
      zip({ path: 'c', name: 'vol_10.zip', trailingNumber: 10, origin: 'B' }),
      zip({ path: 'a', name: 'vol_2.zip', trailingNumber: 2, origin: 'A' }),
      zip({ path: 'b', name: 'vol_1.zip', trailingNumber: 1, origin: 'B' }),
    ]

    expect(resortZips(list).map(z => z.name)).toEqual(['vol_1.zip', 'vol_2.zip', 'vol_10.zip'])
  })

  it('끝 숫자가 없으면 수정일로 폴백한다', () => {
    const list = [
      zip({ path: 'a', name: 'later.zip', mtimeMs: 200 }),
      zip({ path: 'b', name: 'earlier.zip', mtimeMs: 100 }),
    ]

    expect(resortZips(list).map(z => z.name)).toEqual(['earlier.zip', 'later.zip'])
  })
})

describe('hasMixedOrigins', () => {
  it('출처가 하나뿐이면 false', () => {
    expect(hasMixedOrigins([
      zip({ path: 'a', origin: 'A' }),
      zip({ path: 'b', origin: 'A' }),
    ])).toBe(false)
  })

  it('폴더가 섞이거나 직접 고른 파일이 섞이면 true', () => {
    expect(hasMixedOrigins([
      zip({ path: 'a', origin: 'A' }),
      zip({ path: 'b', origin: 'B' }),
    ])).toBe(true)

    expect(hasMixedOrigins([
      zip({ path: 'a', origin: 'A' }),
      zip({ path: 'b' }),
    ])).toBe(true)
  })
})
