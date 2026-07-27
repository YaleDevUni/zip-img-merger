import { useEffect, useRef, type ReactNode } from 'react'

interface ConfirmDialogProps {
  title: string
  body: ReactNode
  note?: string
  /** 되돌릴 수 없는 동작이면 'danger', 되돌릴 수 있으면 'caution' */
  tone?: 'danger' | 'caution'
  confirmLabel: string
  cancelLabel: string
  onConfirm: () => void
  onCancel: () => void
}

export function ConfirmDialog({
  title,
  body,
  note,
  tone = 'danger',
  confirmLabel,
  cancelLabel,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  const accent = tone === 'danger' ? 'var(--error)' : 'var(--warning)'
  const cancelRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    // 되돌릴 수 없는 동작이므로 안전한 쪽(취소)에 포커스를 둔다
    cancelRef.current?.focus()

    function handleKey(e: KeyboardEvent) {
      if (e.key === 'Escape') onCancel()
    }
    document.addEventListener('keydown', handleKey)
    return () => document.removeEventListener('keydown', handleKey)
  }, [onCancel])

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={onCancel}
      style={{
        position: 'fixed',
        inset: 0,
        background: 'rgba(0,0,0,0.55)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 24,
        zIndex: 100,
      }}
    >
      <div
        onClick={e => e.stopPropagation()}
        style={{
          background: 'var(--surface)',
          border: '1px solid var(--border)',
          borderRadius: 10,
          padding: '20px 22px',
          maxWidth: 420,
          width: '100%',
          display: 'flex',
          flexDirection: 'column',
          gap: 12,
          boxShadow: '0 16px 48px rgba(0,0,0,0.45)',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <span style={{ fontSize: 18, lineHeight: 1 }} aria-hidden="true">
            {tone === 'danger' ? '⚠️' : '🗑️'}
          </span>
          <strong style={{ color: accent, fontSize: 15 }}>{title}</strong>
        </div>

        <p style={{ color: 'var(--text)', fontSize: 13, lineHeight: 1.7, margin: 0 }}>
          {body}
        </p>

        {note && (
          <p style={{ color: 'var(--text-dim)', fontSize: 12, lineHeight: 1.6, margin: 0 }}>
            {note}
          </p>
        )}

        <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end', marginTop: 4 }}>
          <button
            ref={cancelRef}
            onClick={onCancel}
            style={{
              background: 'var(--surface-2)',
              color: 'var(--text)',
              border: '1px solid var(--border)',
              padding: '8px 16px',
              borderRadius: 6,
              fontSize: 13,
            }}
          >
            {cancelLabel}
          </button>
          <button
            onClick={onConfirm}
            style={{
              background: accent,
              color: '#fff',
              border: 'none',
              padding: '8px 16px',
              borderRadius: 6,
              fontSize: 13,
              fontWeight: 600,
            }}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  )
}
