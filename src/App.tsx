import { useState } from 'react'
import { useMerge } from './hooks/useMerge'
import { DropZone } from './components/DropZone'
import { FileList } from './components/FileList'
import { OptionsPanel } from './components/OptionsPanel'
import { ProgressBar } from './components/ProgressBar'

const THUMB_SIZES = [50, 80, 120, 200] as const
type ThumbSize = typeof THUMB_SIZES[number]

export default function App() {
  const { state, setFolderPath, setDeleteOriginals, setOutputPath, setOutputFileName, reorderZips, removeZip, merge, reset } = useMerge()
  const { zipFiles, deleteOriginals, outputPath, outputFileName, progress, status, result, error } = state
  const [thumbSize, setThumbSize] = useState<ThumbSize>(50)

  const isBusy = status === 'scanning' || status === 'merging'
  const canMerge = status === 'ready' && zipFiles.length >= 2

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
      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between' }}>
        <div>
          <h1 style={{ fontSize: '1.4rem', fontWeight: 700, marginBottom: 4 }}>
            ZIP Image Merger
          </h1>
          <p style={{ color: 'var(--text-muted)', fontSize: 13 }}>
            파일명 끝 숫자 순서로 ZIP 파일들을 하나로 병합합니다
          </p>
        </div>

        {/* Thumbnail size selector */}
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 6 }}>
          <span style={{ fontSize: 11, color: 'var(--text-dim)' }}>썸네일 크기</span>
          <div style={{ display: 'flex', gap: 4 }}>
            {THUMB_SIZES.map(size => (
              <button
                key={size}
                onClick={() => setThumbSize(size)}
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
      </div>

      {/* Drop zone — disabled while merging or after done */}
      <DropZone
        onFolderSelect={setFolderPath}
        disabled={isBusy}
      />

      {/* Scanning indicator */}
      {status === 'scanning' && (
        <div style={{ color: 'var(--text-muted)', fontSize: 13, textAlign: 'center', padding: '8px 0' }}>
          ZIP 파일 스캔 중...
        </div>
      )}

      {/* No files found error */}
      {error && status === 'idle' && (
        <div style={{
          background: 'rgba(239,68,68,0.1)',
          border: '1px solid rgba(239,68,68,0.3)',
          borderRadius: 8,
          padding: '12px 16px',
          color: 'var(--error)',
          fontSize: 13,
        }}>
          {error}
        </div>
      )}

      {/* File list preview */}
      {zipFiles.length > 0 && (
        <div style={{ flex: 1, minHeight: 200, display: 'flex', flexDirection: 'column' }}>
          <FileList zipFiles={zipFiles} onReorder={reorderZips} onRemove={removeZip} thumbSize={thumbSize} />
        </div>
      )}

      {/* Bottom fixed area: options + button */}
      {/* Options — shown when files are found or merging */}
      {(status === 'ready' || status === 'merging') && (
        <OptionsPanel
          deleteOriginals={deleteOriginals}
          outputPath={outputPath}
          outputFileName={outputFileName}
          onDeleteOriginalsChange={setDeleteOriginals}
          onOutputPathChange={setOutputPath}
          onOutputFileNameChange={setOutputFileName}
          disabled={status === 'merging'}
        />
      )}

      {/* Progress bar */}
      {status === 'merging' && (
        <ProgressBar progress={progress} total={zipFiles.length} />
      )}

      {/* Merge button */}
      {(status === 'ready' || status === 'merging') && (
        <button
          onClick={merge}
          disabled={status === 'merging' || zipFiles.length < 2}
          style={{
            background: status === 'ready' && zipFiles.length >= 2 ? 'var(--accent)' : 'var(--accent-disabled)',
            color: '#fff',
            padding: '12px 24px',
            fontSize: 15,
            fontWeight: 600,
            borderRadius: 8,
          }}
        >
          {status === 'merging' ? '병합 중...' : `ZIP ${zipFiles.length}개 병합하기`}
        </button>
      )}

      {/* Success result */}
      {status === 'done' && result && (
        <div style={{
          background: 'rgba(34,197,94,0.08)',
          border: '1px solid rgba(34,197,94,0.3)',
          borderRadius: 8,
          padding: '16px',
        }}>
          <div style={{ color: 'var(--success)', fontWeight: 600, marginBottom: 8 }}>
            병합 완료
          </div>
          <div style={{ color: 'var(--text-muted)', fontSize: 13, marginBottom: 4 }}>
            총 {result.totalFiles}개 파일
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
          <button
            onClick={reset}
            style={{
              background: 'var(--surface-2)',
              color: 'var(--text)',
              padding: '8px 16px',
              border: '1px solid var(--border)',
            }}
          >
            처음으로
          </button>
        </div>
      )}

      {/* Error result */}
      {status === 'error' && error && (
        <div style={{
          background: 'rgba(239,68,68,0.08)',
          border: '1px solid rgba(239,68,68,0.3)',
          borderRadius: 8,
          padding: '16px',
        }}>
          <div style={{ color: 'var(--error)', fontWeight: 600, marginBottom: 8 }}>
            오류 발생
          </div>
          <div style={{ color: 'var(--text-muted)', fontSize: 13, marginBottom: 12 }}>
            {error}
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
            다시 시도
          </button>
        </div>
      )}
    </div>
  )
}
