import { useState } from 'react'
import { useMerge } from './hooks/useMerge'
import { DropZone } from './components/DropZone'
import { FileList } from './components/FileList'
import { LanguagePicker } from './components/LanguagePicker'
import { OptionsPanel } from './components/OptionsPanel'
import { ProgressBar } from './components/ProgressBar'
import { UnsupportedBrowser } from './components/UnsupportedBrowser'
import { useI18n } from './i18n/index'
import { translateError } from './i18n/errors'
import { platform } from './platform/index'

const THUMB_SIZES = [50, 80, 120, 200] as const
type ThumbSize = typeof THUMB_SIZES[number]

export default function App() {
  const { t } = useI18n()
  const {
    state,
    addFolder,
    addPickedFiles,
    addFromDrop,
    setDeleteOriginals,
    setOutputFolder,
    setOutputFileName,
    reorderZips,
    removeZip,
    sortZips,
    clearZips,
    merge,
    reset,
  } = useMerge()
  const {
    zipFiles, skipped, duplicates, deleteOriginals, output, outputFileName,
    progress, status, result, scanError,
  } = state
  const [thumbSize, setThumbSize] = useState<ThumbSize>(50)

  if (!platform.available) return <UnsupportedBrowser />

  const isBusy = status === 'scanning' || status === 'merging'
  const failureMessage = result && !result.success
    ? translateError(t, result.errorCode, result.errorDetail, result.error)
    : null

  return (
    <div style={{
      height: '100vh',
      padding: '20px 24px',
      display: 'flex',
      flexDirection: 'column',
      gap: 10,
      maxWidth: 800,
      margin: '0 auto',
      overflow: 'hidden',
    }}>
      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 16 }}>
        <div>
          <h1 style={{ fontSize: '1.4rem', fontWeight: 700, marginBottom: 4 }}>
            {t.appTitle}
          </h1>
          <p style={{ color: 'var(--text-muted)', fontSize: 13 }}>
            {t.appSubtitle}
          </p>
        </div>

        <div style={{ display: 'flex', gap: 16, flexShrink: 0 }}>
          {/* Thumbnail size selector */}
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 6 }}>
            <span style={{ fontSize: 11, color: 'var(--text-dim)' }}>{t.thumbSize}</span>
            <div style={{ display: 'flex', gap: 4 }}>
              {THUMB_SIZES.map(size => (
                <button
                  key={size}
                  onClick={() => setThumbSize(size)}
                  aria-pressed={thumbSize === size}
                  style={{
                    background: thumbSize === size ? 'var(--accent)' : 'var(--surface-2)',
                    color: thumbSize === size ? '#fff' : 'var(--text-muted)',
                    border: `1px solid ${thumbSize === size ? 'var(--accent)' : 'var(--border)'}`,
                    padding: '4px 8px',
                    fontSize: 12,
                    borderRadius: 4,
                  }}
                >
                  {size}
                </button>
              ))}
            </div>
          </div>

          <LanguagePicker />
        </div>
      </div>

      <DropZone
        onFolderSelect={addFolder}
        onDrop={addFromDrop}
        onPickFiles={addPickedFiles}
        disabled={isBusy}
      />

      {status === 'scanning' && (
        <div style={{ color: 'var(--text-muted)', fontSize: 13, textAlign: 'center', padding: '8px 0' }}>
          {t.scanning}
        </div>
      )}

      {scanError === 'no-zips-found' && !isBusy && (
        <div style={{
          background: 'rgba(239,68,68,0.1)',
          border: '1px solid rgba(239,68,68,0.3)',
          borderRadius: 8,
          padding: '12px 16px',
          color: 'var(--error)',
          fontSize: 13,
          flexShrink: 0,
        }}>
          {t.noZipsFound}
        </div>
      )}

      {/* Skipped (unreadable) ZIPs — never fail silently */}
      {skipped.length > 0 && status !== 'done' && (
        <div style={{
          background: 'rgba(234,179,8,0.08)',
          border: '1px solid rgba(234,179,8,0.3)',
          borderRadius: 8,
          padding: '10px 14px',
          color: 'var(--warning)',
          fontSize: 12,
          flexShrink: 0,
        }}>
          {t.skippedZips(skipped.length, skipped.join(', '))}
        </div>
      )}

      {/* 이미 담겨 있어 걸러진 항목 — 조용히 무시하면 왜 안 늘었는지 알 수 없다 */}
      {duplicates.length > 0 && status !== 'done' && (
        <div style={{
          background: 'var(--surface)',
          border: '1px solid var(--border)',
          borderRadius: 8,
          padding: '8px 14px',
          color: 'var(--text-muted)',
          fontSize: 12,
          flexShrink: 0,
        }}>
          {t.duplicateZips(duplicates.length, duplicates.join(', '))}
        </div>
      )}

      {zipFiles.length > 0 && (
        <div style={{ flex: 1, minHeight: 200, display: 'flex', flexDirection: 'column' }}>
          <FileList
            zipFiles={zipFiles}
            onReorder={reorderZips}
            onRemove={removeZip}
            onSort={sortZips}
            onClear={clearZips}
            thumbSize={thumbSize}
          />
        </div>
      )}

      {(status === 'ready' || status === 'merging') && (
        <OptionsPanel
          deleteOriginals={deleteOriginals}
          zipCount={zipFiles.length}
          output={output}
          outputFileName={outputFileName}
          onDeleteOriginalsChange={setDeleteOriginals}
          onOutputFolderChange={setOutputFolder}
          onOutputFileNameChange={setOutputFileName}
          disabled={status === 'merging'}
        />
      )}

      {status === 'merging' && (
        <ProgressBar progress={progress} total={zipFiles.length} />
      )}

      {/* ZIP만 골라 담으면 어느 폴더에 쓸지 알 수 없다 — 고르기 전엔 병합할 수 없다 */}
      {status === 'ready' && zipFiles.length > 0 && !output && (
        <div style={{
          color: 'var(--warning)',
          fontSize: 12,
          textAlign: 'center',
          flexShrink: 0,
        }}>
          {t.errNoOutputFolder}
        </div>
      )}

      {(status === 'ready' || status === 'merging') && (
        <button
          onClick={merge}
          disabled={status === 'merging' || zipFiles.length < 2 || !output}
          style={{
            background: status === 'ready' && zipFiles.length >= 2 && output
              ? 'var(--accent)'
              : 'var(--accent-disabled)',
            color: '#fff',
            padding: '12px 24px',
            fontSize: 15,
            fontWeight: 600,
            borderRadius: 8,
            flexShrink: 0,
          }}
        >
          {status === 'merging' ? t.merging : t.mergeButton(zipFiles.length)}
        </button>
      )}

      {status === 'done' && result?.success && (
        <div style={{
          background: 'rgba(34,197,94,0.08)',
          border: '1px solid rgba(34,197,94,0.3)',
          borderRadius: 8,
          padding: '16px',
          flexShrink: 0,
        }}>
          <div style={{ color: 'var(--success)', fontWeight: 600, marginBottom: 8 }}>
            {t.mergeDone}
          </div>
          <div style={{ color: 'var(--text-muted)', fontSize: 13, marginBottom: 4 }}>
            {t.mergeDoneCount(result.totalFiles)}
          </div>
          <div style={{
            color: 'var(--text)',
            fontSize: 12,
            wordBreak: 'break-all',
            fontFamily: 'monospace',
            background: 'var(--surface-2)',
            padding: '8px 10px',
            borderRadius: 6,
            marginBottom: 12,
          }}>
            {result.outputFile}
          </div>
          {result.deleteFailed && result.deleteFailed.length > 0 && (
            <div style={{ color: 'var(--warning)', fontSize: 12, marginBottom: 12 }}>
              {t.deleteFailed(result.deleteFailed.length, result.deleteFailed.join(', '))}
            </div>
          )}
          <button
            onClick={reset}
            style={{
              background: 'var(--surface-2)',
              color: 'var(--text)',
              padding: '8px 16px',
              border: '1px solid var(--border)',
            }}
          >
            {t.startOver}
          </button>
        </div>
      )}

      {status === 'error' && failureMessage && (
        <div style={{
          background: 'rgba(239,68,68,0.08)',
          border: '1px solid rgba(239,68,68,0.3)',
          borderRadius: 8,
          padding: '16px',
          flexShrink: 0,
        }}>
          <div style={{ color: 'var(--error)', fontWeight: 600, marginBottom: 8 }}>
            {t.errorTitle}
          </div>
          <div style={{ color: 'var(--text-muted)', fontSize: 13, marginBottom: 12 }}>
            {failureMessage}
          </div>
          <button
            onClick={reset}
            style={{
              background: 'var(--surface-2)',
              color: 'var(--text)',
              padding: '8px 16px',
              border: '1px solid var(--border)',
            }}
          >
            {t.retry}
          </button>
        </div>
      )}
    </div>
  )
}
