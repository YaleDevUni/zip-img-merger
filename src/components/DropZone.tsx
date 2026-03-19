import { useState, useRef, DragEvent } from 'react'

interface DropZoneProps {
  onFolderSelect: (path: string) => void
  disabled: boolean
}

export function DropZone({ onFolderSelect, disabled }: DropZoneProps) {
  const [isDragging, setIsDragging] = useState(false)
  const [inputValue, setInputValue] = useState('')
  const inputRef = useRef<HTMLInputElement>(null)

  function handleDragOver(e: DragEvent) {
    e.preventDefault()
    if (!disabled) setIsDragging(true)
  }

  function handleDragLeave(e: DragEvent) {
    e.preventDefault()
    setIsDragging(false)
  }

  function handleDrop(e: DragEvent) {
    e.preventDefault()
    setIsDragging(false)
    if (disabled) return
    const file = e.dataTransfer.files[0]
    if (!file) return
    const filePath = (file as File & { path: string }).path
    if (filePath) {
      setInputValue(filePath)
      onFolderSelect(filePath)
    }
  }

  function handleBrowse() {
    window.electronAPI.selectFolder().then(selected => {
      if (selected) {
        setInputValue(selected)
        onFolderSelect(selected)
      }
    })
  }

  function handleInputSubmit() {
    if (inputValue.trim()) onFolderSelect(inputValue.trim())
  }

  function handleKeyDown(e: React.KeyboardEvent) {
    if (e.key === 'Enter') handleInputSubmit()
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
        ref={inputRef}
        type="text"
        value={inputValue}
        onChange={e => setInputValue(e.target.value)}
        onKeyDown={handleKeyDown}
        placeholder="폴더를 드래그하거나 경로를 입력하세요"
        disabled={disabled}
        style={{ flex: 1, minWidth: 0 }}
      />
      <button
        onClick={handleBrowse}
        disabled={disabled}
        style={{
          background: 'var(--surface-2)',
          color: 'var(--text)',
          padding: '6px 12px',
          border: '1px solid var(--border)',
          whiteSpace: 'nowrap',
          flexShrink: 0,
        }}
      >
        탐색
      </button>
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
        확인
      </button>
    </div>
  )
}
