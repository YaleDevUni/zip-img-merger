import { LANGUAGES, LANGUAGE_LABELS, useI18n } from '../i18n/index'

export function LanguagePicker() {
  const { lang, setLang, t } = useI18n()

  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 6 }}>
      <span style={{ fontSize: 11, color: 'var(--text-dim)' }}>{t.language}</span>
      <div style={{ display: 'flex', gap: 4 }}>
        {LANGUAGES.map(code => (
          <button
            key={code}
            onClick={() => setLang(code)}
            aria-pressed={lang === code}
            style={{
              background: lang === code ? 'var(--accent)' : 'var(--surface-2)',
              color: lang === code ? '#fff' : 'var(--text-muted)',
              border: `1px solid ${lang === code ? 'var(--accent)' : 'var(--border)'}`,
              padding: '4px 8px',
              fontSize: 12,
              borderRadius: 4,
            }}
          >
            {LANGUAGE_LABELS[code]}
          </button>
        ))}
      </div>
    </div>
  )
}
