import { useRef, useState } from 'react'
import { useI18n } from '../i18n/index'
import type { ZipFileInfo } from '../types/index'

interface FileListProps {
  zipFiles: ZipFileInfo[]
  onReorder: (newOrder: ZipFileInfo[]) => void
  onRemove: (filePath: string) => void
  thumbSize: number
}

export function FileList({ zipFiles, onReorder, onRemove, thumbSize }: FileListProps) {
  const { t } = useI18n()
  const dragIndex = useRef<number | null>(null)
  const [dropTarget, setDropTarget] = useState<number | null>(null)

  if (zipFiles.length === 0) return null

  const totalFiles = zipFiles.reduce((sum, z) => sum + z.fileCount, 0)

  function handleDragStart(index: number) {
    dragIndex.current = index
  }

  function handleDragOver(e: React.DragEvent, index: number) {
    e.preventDefault()
    if (dragIndex.current !== null && dragIndex.current !== index) {
      setDropTarget(index)
    }
  }

  function handleDrop(e: React.DragEvent, index: number) {
    e.preventDefault()
    const from = dragIndex.current
    if (from === null || from === index) {
      setDropTarget(null)
      return
    }
    const updated = [...zipFiles]
    const [item] = updated.splice(from, 1)
    updated.splice(index, 0, item)
    onReorder(updated)
    dragIndex.current = null
    setDropTarget(null)
  }

  function handleDragEnd() {
    dragIndex.current = null
    setDropTarget(null)
  }

  return (
    <div style={{
      background: 'var(--surface)',
      border: '1px solid var(--border)',
      borderRadius: '8px',
      overflow: 'hidden',
      display: 'flex',
      flexDirection: 'column',
      flex: 1,
      minHeight: 0,
    }}>
      <div style={{
        padding: '12px 16px',
        borderBottom: '1px solid var(--border)',
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
      }}>
        <span style={{ fontWeight: 600 }}>
          {t.foundZips(zipFiles.length)}
        </span>
        <span style={{ color: 'var(--text-muted)', fontSize: 12 }}>
          {t.totalFilesHint(totalFiles)}
        </span>
      </div>

      <div style={{ flex: 1, overflowY: 'auto', minHeight: 0 }}>
        {zipFiles.map((zip, index) => {
          const startNum = zipFiles.slice(0, index).reduce((s, z) => s + z.fileCount, 0) + 1
          const endNum = startNum + zip.fileCount - 1
          const isDropTarget = dropTarget === index

          return (
            <div
              key={zip.path}
              draggable
              onDragStart={() => handleDragStart(index)}
              onDragOver={e => handleDragOver(e, index)}
              onDrop={e => handleDrop(e, index)}
              onDragEnd={handleDragEnd}
              style={{
                display: 'flex',
                alignItems: 'center',
                padding: '10px 16px',
                borderBottom: index < zipFiles.length - 1 ? '1px solid var(--border)' : 'none',
                borderTop: isDropTarget ? '2px solid var(--accent)' : '2px solid transparent',
                gap: 10,
                cursor: 'grab',
                background: isDropTarget ? 'rgba(99,102,241,0.05)' : 'transparent',
                transition: 'background 0.1s',
              }}
            >
              {/* drag handle */}
              <span style={{ color: 'var(--text-dim)', fontSize: 14, flexShrink: 0, lineHeight: 1 }}>
                ⠿
              </span>

              {/* thumbnail */}
              <div style={{
                width: thumbSize,
                height: thumbSize,
                borderRadius: 4,
                overflow: 'hidden',
                flexShrink: 0,
                background: 'var(--surface-2)',
                border: '1px solid var(--border)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}>
                {zip.thumbnail
                  ? <img src={zip.thumbnail} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                  : <span style={{ fontSize: 16 }}>🗜</span>
                }
              </div>

              {/* order badge */}
              <span style={{
                background: 'var(--surface-2)',
                color: 'var(--accent)',
                borderRadius: 4,
                padding: '2px 7px',
                fontSize: 12,
                fontWeight: 600,
                minWidth: 28,
                textAlign: 'center',
                flexShrink: 0,
              }}>
                {index + 1}
              </span>

              <span style={{ flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', fontSize: 13 }}>
                {zip.name}
              </span>

              <span style={{ color: 'var(--text-muted)', fontSize: 12, whiteSpace: 'nowrap' }}>
                {t.fileCount(zip.fileCount)}
              </span>

              <span style={{ color: 'var(--text-dim)', fontSize: 12, whiteSpace: 'nowrap', fontFamily: 'monospace' }}>
                {String(startNum).padStart(5, '0')}–{String(endNum).padStart(5, '0')}
              </span>

              <button
                onClick={e => { e.stopPropagation(); onRemove(zip.path) }}
                title={t.removeFromList}
                style={{
                  background: 'transparent',
                  color: 'var(--text-dim)',
                  padding: '2px 6px',
                  border: 'none',
                  fontSize: 16,
                  lineHeight: 1,
                  borderRadius: 4,
                  flexShrink: 0,
                  cursor: 'pointer',
                }}
                onMouseEnter={e => (e.currentTarget.style.color = 'var(--error)')}
                onMouseLeave={e => (e.currentTarget.style.color = 'var(--text-dim)')}
              >
                ×
              </button>
            </div>
          )
        })}
      </div>
    </div>
  )
}
