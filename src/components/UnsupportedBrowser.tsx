import { LanguagePicker } from './LanguagePicker'
import { useI18n } from '../i18n/index'

export function UnsupportedBrowser() {
  const { t } = useI18n()

  return (
    <div style={{
      minHeight: '100vh',
      padding: '20px 24px',
      maxWidth: 800,
      margin: '0 auto',
      display: 'flex',
      flexDirection: 'column',
      gap: 16,
    }}>
      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between' }}>
        <h1 style={{ fontSize: '1.4rem', fontWeight: 700 }}>{t.appTitle}</h1>
        <LanguagePicker />
      </div>

      <div style={{
        background: 'rgba(234,179,8,0.08)',
        border: '1px solid rgba(234,179,8,0.3)',
        borderRadius: 8,
        padding: '20px',
        display: 'flex',
        flexDirection: 'column',
        gap: 12,
      }}>
        <div style={{ color: 'var(--warning)', fontWeight: 600, fontSize: 15 }}>
          {t.unsupportedTitle}
        </div>
        <p style={{ color: 'var(--text-muted)', fontSize: 13, lineHeight: 1.7 }}>
          {t.unsupportedBody}
        </p>
        <p style={{ color: 'var(--text)', fontSize: 13, lineHeight: 1.7 }}>
          {t.unsupportedHint}
        </p>
      </div>
    </div>
  )
}
