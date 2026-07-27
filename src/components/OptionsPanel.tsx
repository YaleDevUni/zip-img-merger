import { useState, type DragEvent } from 'react'
import { useI18n } from '../i18n/index'
import { platform, type FolderRef } from '../platform/index'
import { ConfirmDialog } from './ConfirmDialog'

interface OptionsPanelProps {
  deleteOriginals: boolean
  zipCount: number
  output: FolderRef | null
  outputFileName: string
  onDeleteOriginalsChange: (value: boolean) => void
  onOutputFolderChange: (ref: FolderRef) => void
  onOutputFileNameChange: (name: string) => void
  disabled: boolean
}

export function OptionsPanel({
  deleteOriginals,
  zipCount,
  output,
  outputFileName,
  onDeleteOriginalsChange,
  onOutputFolderChange,
  onOutputFileNameChange,
  disabled,
}: OptionsPanelProps) {
  const { t } = useI18n()
  const [isDraggingOutput, setIsDraggingOutput] = useState(false)
  const [confirmingDelete, setConfirmingDelete] = useState(false)

  // 휴지통으로 가는지 영구 삭제인지에 따라 문구와 경고 수위가 다르다
  const toTrash = platform.deletesToTrash
  const disposeLabel = toTrash ? t.deleteOriginalsTrash : t.deleteOriginals
  const warnTitle = toTrash ? t.deleteWarnTitleTrash : t.deleteWarnTitle
  const warnBody = toTrash ? t.deleteWarnBodyTrash(zipCount) : t.deleteWarnBody(zipCount)

  // 켤 때만 확인을 받는다. 끄는 것은 안전한 방향이라 그냥 반영한다.
  function handleDeleteToggle(checked: boolean) {
    if (checked) setConfirmingDelete(true)
    else onDeleteOriginalsChange(false)
  }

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
        // 켜져 있으면 되돌릴 수 없는 상태라는 걸 계속 보이게 한다
        color: deleteOriginals ? 'var(--warning)' : 'inherit',
        fontWeight: deleteOriginals ? 600 : 400,
        alignSelf: 'flex-start',
      }}>
        <input
          type="checkbox"
          checked={deleteOriginals}
          onChange={e => handleDeleteToggle(e.target.checked)}
          disabled={disabled}
          style={{
            width: 14,
            height: 14,
            accentColor: deleteOriginals
              ? (toTrash ? 'var(--warning)' : 'var(--error)')
              : 'var(--accent)',
            cursor: 'inherit',
          }}
        />
        {disposeLabel}
      </label>

      {confirmingDelete && (
        <ConfirmDialog
          title={warnTitle}
          body={warnBody}
          note={t.deleteWarnNote}
          tone={toTrash ? 'caution' : 'danger'}
          confirmLabel={t.deleteWarnConfirm}
          cancelLabel={t.cancel}
          onConfirm={() => {
            onDeleteOriginalsChange(true)
            setConfirmingDelete(false)
          }}
          onCancel={() => setConfirmingDelete(false)}
        />
      )}
    </div>
  )
}
