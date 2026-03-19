import type { MergeProgress } from '../types/index'

interface ProgressBarProps {
  progress: MergeProgress | null
  total: number
}

export function ProgressBar({ progress, total }: ProgressBarProps) {
  const percent = progress ? Math.round((progress.current / progress.total) * 100) : 0

  return (
    <div style={{
      background: 'var(--surface)',
      border: '1px solid var(--border)',
      borderRadius: '8px',
      padding: '16px',
    }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}>
        <span style={{ fontSize: 13, color: 'var(--text-muted)' }}>
          {progress
            ? `처리 중: ${progress.currentFile}`
            : '병합 준비 중...'}
        </span>
        <span style={{ fontSize: 13, fontWeight: 600 }}>
          {progress ? `${progress.current} / ${progress.total}` : `0 / ${total}`}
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
