import { useState, type DragEvent } from 'react'
import { useI18n } from '../i18n/index'
import { platform, type FolderRef } from '../platform/index'

interface DropZoneProps {
  onFolderSelect: (ref: FolderRef) => void
  disabled: boolean
}

export function DropZone({ onFolderSelect, disabled }: DropZoneProps) {
  const { t } = useI18n()
  const [isDragging, setIsDragging] = useState(false)
  const [inputValue, setInputValue] = useState('')

  function handleDragOver(e: DragEvent) {
    e.preventDefault()
    if (!disabled) setIsDragging(true)
  }

  function handleDragLeave(e: DragEvent) {
    e.preventDefault()
    setIsDragging(false)
  }

  async function handleDrop(e: DragEvent) {
    e.preventDefault()
    setIsDragging(false)
    if (disabled) return
    const ref = await platform.folderFromDrop(e.nativeEvent)
    if (ref) {
      setInputValue(ref.label)
      onFolderSelect(ref)
    }
  }

  async function handleBrowse() {
    const ref = await platform.pickFolder('readwrite')
    if (ref) {
      setInputValue(ref.label)
      onFolderSelect(ref)
    }
  }

  function handleInputSubmit() {
    const ref = platform.folderFromPath(inputValue)
    if (ref) onFolderSelect(ref)
  }

  return (
    <div
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: 8,
        padding: '10px 12px',
        border: `1px dashed ${isDragging ? 'var(--border-focus)' : 'var(--border)'}`,
        borderRadius: 8,
        background: isDragging ? 'rgba(99,102,241,0.06)' : 'var(--surface)',
        transition: 'border-color 0.15s, background 0.15s',
        opacity: disabled ? 0.6 : 1,
        flexShrink: 0,
      }}
    >
      <span style={{ fontSize: 18, flexShrink: 0 }}>📁</span>

      <input
        type="text"
        value={inputValue}
        onChange={e => setInputValue(e.target.value)}
        onKeyDown={e => { if (e.key === 'Enter') handleInputSubmit() }}
        placeholder={platform.supportsPathInput ? t.dropPlaceholder : t.dropPlaceholderWeb}
        disabled={disabled || !platform.supportsPathInput}
        readOnly={!platform.supportsPathInput}
        style={{ flex: 1, minWidth: 0 }}
      />

      <button
        onClick={handleBrowse}
        disabled={disabled}
        style={{
          background: platform.supportsPathInput ? 'var(--surface-2)' : 'var(--accent)',
          color: platform.supportsPathInput ? 'var(--text)' : '#fff',
          padding: '6px 12px',
          border: platform.supportsPathInput ? '1px solid var(--border)' : 'none',
          whiteSpace: 'nowrap',
          flexShrink: 0,
        }}
      >
        {platform.supportsPathInput ? t.browse : t.selectFolder}
      </button>

      {/* 경로 직접 입력은 Electron에서만 의미가 있다 */}
      {platform.supportsPathInput && (
        <button
          onClick={handleInputSubmit}
          disabled={disabled || !inputValue.trim()}
          style={{
            background: 'var(--accent)',
            color: '#fff',
            padding: '6px 12px',
            whiteSpace: 'nowrap',
            flexShrink: 0,
          }}
        >
          {t.confirm}
        </button>
      )}
    </div>
  )
}
