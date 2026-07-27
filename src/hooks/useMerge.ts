import { useState, useEffect, useCallback } from 'react'
import type { MergeResult, MergeProgress, ZipFileInfo } from '../types/index'
import { deriveOutputFileName } from '../lib/sort'
import { platform, type FolderRef } from '../platform/index'

export type MergeStatus = 'idle' | 'scanning' | 'ready' | 'merging' | 'done' | 'error'

/** 코드로 표현한 스캔 단계 오류 (UI에서 번역한다) */
export type ScanError = 'no-zips-found' | null

interface MergeState {
  source: FolderRef | null
  output: FolderRef | null
  zipFiles: ZipFileInfo[]
  skipped: string[]
  deleteOriginals: boolean
  outputFileName: string
  progress: MergeProgress | null
  status: MergeStatus
  result: MergeResult | null
  scanError: ScanError
}

const INITIAL_STATE: MergeState = {
  source: null,
  output: null,
  zipFiles: [],
  skipped: [],
  // 되돌릴 수 없는 동작이라 기본은 꺼둔다. 켤 때 OptionsPanel이 확인을 받는다.
  deleteOriginals: false,
  outputFileName: 'merged.zip',
  progress: null,
  status: 'idle',
  result: null,
  scanError: null,
}

export function useMerge() {
  const [state, setState] = useState<MergeState>(INITIAL_STATE)

  useEffect(() => platform.onProgress(progress => {
    setState(prev => ({ ...prev, progress }))
  }), [])

  const setSourceFolder = useCallback(async (ref: FolderRef) => {
    setState(prev => ({
      ...prev,
      source: ref,
      status: 'scanning',
      zipFiles: [],
      skipped: [],
      scanError: null,
      result: null,
    }))
    try {
      const { files, skipped } = await platform.scanFolder(ref)
      setState(prev => ({
        ...prev,
        zipFiles: files,
        skipped,
        output: ref,
        outputFileName: deriveOutputFileName(files),
        status: files.length > 0 ? 'ready' : 'idle',
        scanError: files.length === 0 ? 'no-zips-found' : null,
      }))
    } catch (e) {
      setState(prev => ({
        ...prev,
        status: 'error',
        result: {
          success: false,
          outputFile: '',
          totalFiles: 0,
          errorCode: 'unknown',
          error: String(e),
        },
      }))
    }
  }, [])

  const setDeleteOriginals = useCallback((value: boolean) => {
    setState(prev => ({ ...prev, deleteOriginals: value }))
  }, [])

  const setOutputFolder = useCallback((ref: FolderRef) => {
    setState(prev => ({ ...prev, output: ref }))
  }, [])

  const setOutputFileName = useCallback((outputFileName: string) => {
    setState(prev => ({ ...prev, outputFileName }))
  }, [])

  const merge = useCallback(async () => {
    if (!state.source || !state.output) return
    const request = {
      source: state.source,
      output: state.output,
      zipFiles: state.zipFiles,
      deleteOriginals: state.deleteOriginals,
      outputFileName: state.outputFileName,
    }
    setState(prev => ({ ...prev, status: 'merging', progress: null }))
    try {
      const result = await platform.merge(request)
      setState(prev => ({
        ...prev,
        status: result.success ? 'done' : 'error',
        result,
      }))
    } catch (e) {
      setState(prev => ({
        ...prev,
        status: 'error',
        result: {
          success: false,
          outputFile: '',
          totalFiles: 0,
          errorCode: 'unknown',
          error: String(e),
        },
      }))
    }
  }, [state.source, state.output, state.zipFiles, state.deleteOriginals, state.outputFileName])

  const removeZip = useCallback((filePath: string) => {
    setState(prev => {
      const zipFiles = prev.zipFiles.filter(z => z.path !== filePath)
      return { ...prev, zipFiles, status: zipFiles.length > 0 ? 'ready' : 'idle' }
    })
  }, [])

  const reorderZips = useCallback((zipFiles: ZipFileInfo[]) => {
    setState(prev => ({ ...prev, zipFiles }))
  }, [])

  const reset = useCallback(() => setState(INITIAL_STATE), [])

  return {
    state,
    setSourceFolder,
    setDeleteOriginals,
    setOutputFolder,
    setOutputFileName,
    reorderZips,
    removeZip,
    merge,
    reset,
  }
}
