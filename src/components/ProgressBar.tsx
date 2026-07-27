import { useI18n } from '../i18n/index'
import type { MergeProgress } from '../types/index'

interface ProgressBarProps {
  progress: MergeProgress | null
  total: number
}

export function ProgressBar({ progress, total }: ProgressBarProps) {
  const { lang, t } = useI18n()

  // 파일 단위 진행률이 ZIP 단위보다 훨씬 부드럽다.
  // totalFiles는 스캔 시점의 추정치라 100%를 넘지 않도록 자른다.
  const percent = progress && progress.totalFiles > 0
    ? Math.min(100, Math.round((progress.filesWritten / progress.totalFiles) * 100))
    : 0

  const locale = lang === 'ko' ? 'ko-KR' : 'en-US'

  return (
    <div style={{
      background: 'var(--surface)',
      border: '1px solid var(--border)',
      borderRadius: '8px',
      padding: '16px',
      flexShrink: 0,
    }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8, gap: 12 }}>
        <span style={{
          fontSize: 13,
          color: 'var(--text-muted)',
          overflow: 'hidden',
          textOverflow: 'ellipsis',
          whiteSpace: 'nowrap',
        }}>
          {progress ? t.processing(progress.currentFile) : t.preparingMerge}
        </span>
        <span style={{ fontSize: 13, fontWeight: 600, whiteSpace: 'nowrap' }}>
          {progress
            ? t.progressCounts(
                progress.currentZip,
                progress.totalZips,
                progress.filesWritten.toLocaleString(locale),
                progress.totalFiles.toLocaleString(locale)
              )
            : t.progressIdle(total)}
        </span>
      </div>

      <div style={{
        height: 6,
        background: 'var(--surface-2)',
        borderRadius: 3,
        overflow: 'hidden',
      }}>
        <div style={{
          height: '100%',
          width: `${percent}%`,
          background: 'var(--accent)',
          borderRadius: 3,
          transition: 'width 0.3s ease',
        }} />
      </div>
    </div>
  )
}
