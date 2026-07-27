import { describe, it, expect } from 'vitest'
import { LANGUAGES, MESSAGES } from '../src/i18n/messages'
import { translateError } from '../src/i18n/errors'
import type { MergeErrorCode } from '../src/types/index'

const ALL_CODES: MergeErrorCode[] = [
  'no-files',
  'no-output-folder',
  'output-not-found',
  'output-collision',
  'permission-denied',
  'folder-expired',
  'unknown',
]

describe('messages', () => {
  it('모든 언어가 같은 키를 가진다', () => {
    const reference = Object.keys(MESSAGES.ko).sort()
    for (const lang of LANGUAGES) {
      expect(Object.keys(MESSAGES[lang]).sort(), `${lang} keys`).toEqual(reference)
    }
  })

  it('같은 키는 모든 언어에서 같은 종류(문자열/함수)다', () => {
    for (const key of Object.keys(MESSAGES.ko) as (keyof typeof MESSAGES.ko)[]) {
      const kinds = LANGUAGES.map(lang => typeof MESSAGES[lang][key])
      expect(new Set(kinds).size, `${String(key)} kind mismatch`).toBe(1)
    }
  })

  it('빈 문자열인 메시지가 없다', () => {
    for (const lang of LANGUAGES) {
      for (const [key, value] of Object.entries(MESSAGES[lang])) {
        if (typeof value === 'string') {
          expect(value.trim(), `${lang}.${key}`).not.toBe('')
        }
      }
    }
  })
})

describe('translateError', () => {
  it('모든 오류 코드가 두 언어 모두에서 비어 있지 않은 문장을 만든다', () => {
    for (const lang of LANGUAGES) {
      for (const code of ALL_CODES) {
        const message = translateError(MESSAGES[lang], code, 'detail.zip', 'raw')
        expect(message.trim(), `${lang}/${code}`).not.toBe('')
      }
    }
  })

  it('충돌 오류에 파일명을 담는다', () => {
    expect(translateError(MESSAGES.ko, 'output-collision', 'v_1.zip', undefined)).toContain('v_1.zip')
    expect(translateError(MESSAGES.en, 'output-collision', 'v_1.zip', undefined)).toContain('v_1.zip')
  })

  it('알 수 없는 코드는 unknown으로 처리한다', () => {
    const message = translateError(MESSAGES.en, undefined, undefined, 'boom')
    expect(message).toContain('boom')
  })
})
