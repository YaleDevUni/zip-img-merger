import { useState, type DragEvent as ReactDragEvent } from 'react'
import { useI18n } from '../i18n/index'
import { platform, type FolderRef } from '../platform/index'

interface DropZoneProps {
  /** 폴더 하나를 골랐을 때 */
  onFolderSelect: (ref: FolderRef) => void
  /** 폴더·ZIP 파일이 섞여 떨어졌을 때 */
  onDrop: (event: DragEvent) => void
  /** 파일 선택기로 ZIP을 직접 고를 때 */
  onPickFiles: () => void
  disabled: boolean
}

export function DropZone({ onFolderSelect, onDrop, onPickFiles, disabled }: DropZoneProps) {
  const { t } = useI18n()
  const [isDragging, setIsDragging] = useState(false)
  const [inputValue, setInputValue] = useState('')

  const canPickFiles = platform.supportsFilePick

  function handleDragOver(e: ReactDragEvent) {
    e.preventDefault()
    if (!disabled) setIsDragging(true)
  }

  function handleDragLeave(e: ReactDragEvent) {
    e.preventDefault()
    setIsDragging(false)
  }

  function handleDrop(e: ReactDragEvent) {
    e.preventDefault()
    setIsDragging(false)
    if (disabled) return
    // DataTransferItemList는 핸들러가 끝나면 비워진다 — await 없이 그대로 넘긴다
    onDrop(e.nativeEvent)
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

  const buttonStyle = {
    padding: '6px 12px',
    whiteSpace: 'nowrap' as const,
    flexShrink: 0,
  }

  return (
    <div
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      style={{
        display: 'flex',
        flexDirection: 'column',
        gap: 6,
        padding: '10px 12px',
        border: `1px dashed ${isDragging ? 'var(--border-focus)' : 'var(--border)'}`,
        borderRadius: 8,
        background: isDragging ? 'rgba(99,102,241,0.06)' : 'var(--surface)',
        transition: 'border-color 0.15s, background 0.15s',
        opacity: disabled ? 0.6 : 1,
        flexShrink: 0,
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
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
            ...buttonStyle,
            background: 'var(--surface-2)',
            color: 'var(--text)',
            border: '1px solid var(--border)',
          }}
        >
          {platform.supportsPathInput ? t.browse : t.addFolder}
        </button>

        {/* ZIP을 폴더째가 아니라 개별로 고르는 길 (웹 전용) */}
        {canPickFiles && (
          <button
            onClick={onPickFiles}
            disabled={disabled}
            style={{ ...buttonStyle, background: 'var(--accent)', color: '#fff', border: 'none' }}
          >
            {t.addZipFiles}
          </button>
        )}

        {/* 경로 직접 입력은 Electron에서만 의미가 있다 */}
        {platform.supportsPathInput && (
          <button
            onClick={handleInputSubmit}
            disabled={disabled || !inputValue.trim()}
            style={{ ...buttonStyle, background: 'var(--accent)', color: '#fff' }}
          >
            {t.confirm}
          </button>
        )}
      </div>

      {canPickFiles && (
        <span style={{ fontSize: 11, color: 'var(--text-dim)', paddingLeft: 26 }}>
          {t.addMoreHint}
        </span>
      )}
    </div>
  )
}
