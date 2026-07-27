import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { LANGUAGES, MESSAGES, type Lang, type Messages } from './messages'

const STORAGE_KEY = 'zim.lang'

function isLang(value: unknown): value is Lang {
  return typeof value === 'string' && (LANGUAGES as readonly string[]).includes(value)
}

/** 저장된 선택 → 브라우저 언어 → 영어 */
export function detectLang(): Lang {
  try {
    const saved = localStorage.getItem(STORAGE_KEY)
    if (isLang(saved)) return saved
  } catch {
    // localStorage 접근이 막힌 환경 — 자동 감지로 넘어간다
  }
  const preferred = typeof navigator !== 'undefined' ? navigator.languages ?? [navigator.language] : []
  for (const tag of preferred) {
    if (typeof tag === 'string' && tag.toLowerCase().startsWith('ko')) return 'ko'
  }
  return 'en'
}

interface I18nValue {
  lang: Lang
  setLang: (lang: Lang) => void
  t: Messages
}

const I18nContext = createContext<I18nValue | null>(null)

export function I18nProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>(detectLang)

  useEffect(() => {
    document.documentElement.lang = lang
  }, [lang])

  const setLang = useCallback((next: Lang) => {
    setLangState(next)
    try {
      localStorage.setItem(STORAGE_KEY, next)
    } catch {
      // 저장 실패는 무시 — 이번 세션에만 적용된다
    }
  }, [])

  const value = useMemo<I18nValue>(
    () => ({ lang, setLang, t: MESSAGES[lang] }),
    [lang, setLang]
  )

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>
}

export function useI18n(): I18nValue {
  const value = useContext(I18nContext)
  if (!value) throw new Error('useI18n must be used inside <I18nProvider>')
  return value
}

export { LANGUAGES, LANGUAGE_LABELS } from './messages'
export type { Lang } from './messages'
