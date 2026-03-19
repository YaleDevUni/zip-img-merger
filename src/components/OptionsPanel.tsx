import { useState } from 'react'

interface OptionsPanelProps {
  deleteOriginals: boolean
  outputPath: string
  outputFileName: string
  onDeleteOriginalsChange: (value: boolean) => void
  onOutputPathChange: (path: string) => void
  onOutputFileNameChange: (name: string) => void
  disabled: boolean
}

export function OptionsPanel({
  deleteOriginals,
  outputPath,
  outputFileName,
  onDeleteOriginalsChange,
  onOutputPathChange,
  onOutputFileNameChange,
  disabled,
}: OptionsPanelProps) {
  const [isDraggingOutput, setIsDraggingOutput] = useState(false)

  function handleBrowseOutput() {
    window.electronAPI.selectFolder().then(selected => {
      if (selected) onOutputPathChange(selected)
    })
  }

  function handleOutputDrop(e: React.DragEvent) {
    e.preventDefault()
    setIsDraggingOutput(false)
    if (disabled) return
    const file = e.dataTransfer.files[0]
    if (file) {
      const p = (file as File & { path: string }).path
      if (p) onOutputPathChange(p)
    }
  }

  return (
    <div style={{
      background: 'var(--surface)',
      border: '1px solid var(--border)',
      borderRadius: 8,
      padding: '10px 14px',
      display: 'flex',
      flexDirection: 'column',
      gap: 8,
      flexShrink: 0,
    }}>
      {/* Row 1: output path + filename */}
      <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
        {/* output path */}
        <div
          onDragOver={e => { e.preventDefault(); if (!disabled) setIsDraggingOutput(true) }}
          onDragLeave={() => setIsDraggingOutput(false)}
          onDrop={handleOutputDrop}
          style={{
            flex: 2,
            display: 'flex',
            gap: 6,
            border: `1px dashed ${isDraggingOutput ? 'var(--border-focus)' : 'transparent'}`,
            borderRadius: 6,
            padding: isDraggingOutput ? '3px' : '0',
            background: isDraggingOutput ? 'rgba(99,102,241,0.05)' : 'transparent',
            transition: 'all 0.1s',
          }}
        >
          <input
            type="text"
            value={outputPath}
            onChange={e => onOutputPathChange(e.target.value)}
            disabled={disabled}
            placeholder="아웃풋 경로 (폴더 드래그 가능)"
            style={{ flex: 1, minWidth: 0 }}
          />
          <button
            onClick={handleBrowseOutput}
            disabled={disabled}
            style={{
              background: 'var(--surface-2)',
              color: 'var(--text)',
              padding: '6px 10px',
              border: '1px solid var(--border)',
              whiteSpace: 'nowrap',
            }}
          >
            탐색
          </button>
        </div>

        {/* divider */}
        <span style={{ color: 'var(--border)', fontSize: 18, flexShrink: 0 }}>│</span>

        {/* output filename */}
        <input
          type="text"
          value={outputFileName}
          onChange={e => onOutputFileNameChange(e.target.value)}
          disabled={disabled}
          placeholder="파일명.zip"
          style={{ flex: 1, minWidth: 0 }}
        />
      </div>

      {/* Row 2: delete originals checkbox */}
      <label style={{
        display: 'flex',
        alignItems: 'center',
        gap: 8,
        cursor: disabled ? 'not-allowed' : 'pointer',
        opacity: disabled ? 0.5 : 1,
        fontSize: 13,
      }}>
        <input
          type="checkbox"
          checked={deleteOriginals}
          onChange={e => onDeleteOriginalsChange(e.target.checked)}
          disabled={disabled}
          style={{ width: 14, height: 14, accentColor: 'var(--accent)', cursor: 'inherit' }}
        />
        병합 후 원본 ZIP 삭제
      </label>
    </div>
  )
}
