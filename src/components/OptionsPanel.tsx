import { useState, type DragEvent } from 'react'
import { useI18n } from '../i18n/index'
import { platform, type FolderRef } from '../platform/index'

interface OptionsPanelProps {
  deleteOriginals: boolean
  output: FolderRef | null
  outputFileName: string
  onDeleteOriginalsChange: (value: boolean) => void
  onOutputFolderChange: (ref: FolderRef) => void
  onOutputFileNameChange: (name: string) => void
  disabled: boolean
}

export function OptionsPanel({
  deleteOriginals,
  output,
  outputFileName,
  onDeleteOriginalsChange,
  onOutputFolderChange,
  onOutputFileNameChange,
  disabled,
}: OptionsPanelProps) {
  const { t } = useI18n()
  const [isDraggingOutput, setIsDraggingOutput] = useState(false)

  async function handleBrowseOutput() {
    const ref = await platform.pickFolder('readwrite')
    if (ref) onOutputFolderChange(ref)
  }

  async function handleOutputDrop(e: DragEvent) {
    e.preventDefault()
    setIsDraggingOutput(false)
    if (disabled) return
    const ref = await platform.folderFromDrop(e.nativeEvent)
    if (ref) onOutputFolderChange(ref)
  }

  function handleOutputTyped(value: string) {
    const ref = platform.folderFromPath(value)
    if (ref) onOutputFolderChange(ref)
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
      {/* Row 1: output folder + filename */}
      <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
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
            value={output?.label ?? ''}
            onChange={e => handleOutputTyped(e.target.value)}
            disabled={disabled || !platform.supportsPathInput}
            readOnly={!platform.supportsPathInput}
            placeholder={platform.supportsPathInput ? t.outputPathPlaceholder : t.outputFolderPlaceholder}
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
            {platform.supportsPathInput ? t.browse : t.selectFolder}
          </button>
        </div>

        <span style={{ color: 'var(--border)', fontSize: 18, flexShrink: 0 }}>│</span>

        <input
          type="text"
          value={outputFileName}
          onChange={e => onOutputFileNameChange(e.target.value)}
          disabled={disabled}
          placeholder={t.outputFileNamePlaceholder}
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
        {t.deleteOriginals}
      </label>
    </div>
  )
}
