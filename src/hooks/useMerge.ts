import { useState, useEffect, useCallback } from 'react'
import type { MergeResult, MergeProgress, ZipFileInfo } from '../types/index'
import { appendZips, resortZips } from '../lib/list'
import { deriveOutputFileName } from '../lib/sort'
import { platform, type FolderRef, type ZipAddResult } from '../platform/index'

export type MergeStatus = 'idle' | 'scanning' | 'ready' | 'merging' | 'done' | 'error'

/** 코드로 표현한 스캔 단계 오류 (UI에서 번역한다) */
export type ScanError = 'no-zips-found' | null

interface MergeState {
  output: FolderRef | null
  zipFiles: ZipFileInfo[]
  skipped: string[]
  /** 이미 목록에 있어 걸러진 항목 (마지막 추가 기준) */
  duplicates: string[]
  deleteOriginals: boolean
  outputFileName: string
  /** 사용자가 파일명을 직접 고쳤는가. 고쳤다면 자동으로 덮어쓰지 않는다 */
  outputNameTouched: boolean
  progress: MergeProgress | null
  status: MergeStatus
  result: MergeResult | null
  scanError: ScanError
}

const INITIAL_STATE: MergeState = {
  output: null,
  zipFiles: [],
  skipped: [],
  duplicates: [],
  // 되돌릴 수 없는 동작이라 기본은 꺼둔다. 켤 때 OptionsPanel이 확인을 받는다.
  deleteOriginals: false,
  outputFileName: 'merged.zip',
  outputNameTouched: false,
  progress: null,
  status: 'idle',
  result: null,
  scanError: null,
}

function errorState(prev: MergeState, e: unknown): MergeState {
  return {
    ...prev,
    status: 'error',
    result: {
      success: false,
      outputFile: '',
      totalFiles: 0,
      errorCode: 'unknown',
      error: String(e),
    },
  }
}

export function useMerge() {
  const [state, setState] = useState<MergeState>(INITIAL_STATE)

  useEffect(() => platform.onProgress(progress => {
    setState(prev => ({ ...prev, progress }))
  }), [])

  /**
   * 목록에 ZIP을 더한다. 폴더든 개별 파일이든 같은 경로로 들어오고,
   * 기존 목록을 지우지 않는다 — 여러 폴더에서 모아 담을 수 있어야 한다.
   */
  const addZips = useCallback(async (load: () => Promise<ZipAddResult>) => {
    setState(prev => ({
      ...prev,
      status: 'scanning',
      skipped: [],
      duplicates: [],
      scanError: null,
      result: null,
    }))
    try {
      const { files, skipped, folder } = await load()
      setState(prev => {
        const { zipFiles, added, duplicates } = appendZips(prev.zipFiles, files)
        return {
          ...prev,
          zipFiles,
          skipped,
          duplicates,
          // 아웃풋 폴더는 처음 담은 폴더를 기본값으로 쓴다
          output: prev.output ?? folder ?? null,
          outputFileName: prev.outputNameTouched
            ? prev.outputFileName
            : deriveOutputFileName(zipFiles),
          status: zipFiles.length > 0 ? 'ready' : 'idle',
          scanError: added.length === 0 && duplicates.length === 0 ? 'no-zips-found' : null,
        }
      })
    } catch (e) {
      setState(prev => errorState(prev, e))
    }
  }, [])

  const addFolder = useCallback((ref: FolderRef) => addZips(async () => ({
    ...(await platform.scanFolder(ref)),
    folder: ref,
  })), [addZips])

  const addPickedFiles = useCallback(() => {
    if (!platform.pickZipFiles) return Promise.resolve()
    return addZips(() => platform.pickZipFiles!())
  }, [addZips])

  const addFromDrop = useCallback(async (event: DragEvent) => {
    if (platform.zipsFromDrop) return addZips(() => platform.zipsFromDrop!(event))
    // 폴더 단위만 지원하는 플랫폼 (deprecated Electron)
    const ref = await platform.folderFromDrop(event)
    if (ref) await addFolder(ref)
  }, [addZips, addFolder])

  const setDeleteOriginals = useCallback((value: boolean) => {
    setState(prev => ({ ...prev, deleteOriginals: value }))
  }, [])

  const setOutputFolder = useCallback((ref: FolderRef) => {
    setState(prev => ({ ...prev, output: ref }))
  }, [])

  const setOutputFileName = useCallback((outputFileName: string) => {
    setState(prev => ({ ...prev, outputFileName, outputNameTouched: true }))
  }, [])

  const merge = useCallback(async () => {
    if (!state.output) return
    const request = {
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
      setState(prev => errorState(prev, e))
    }
  }, [state.output, state.zipFiles, state.deleteOriginals, state.outputFileName])

  const removeZip = useCallback((filePath: string) => {
    platform.release?.([filePath])
    setState(prev => {
      const zipFiles = prev.zipFiles.filter(z => z.path !== filePath)
      return {
        ...prev,
        zipFiles,
        status: zipFiles.length > 0 ? 'ready' : 'idle',
        outputFileName: prev.outputNameTouched
          ? prev.outputFileName
          : deriveOutputFileName(zipFiles),
      }
    })
  }, [])

  const reorderZips = useCallback((zipFiles: ZipFileInfo[]) => {
    setState(prev => ({ ...prev, zipFiles }))
  }, [])

  /** 여러 곳에서 모아 담으면 담은 순서가 곧 읽는 순서는 아니다 */
  const sortZips = useCallback(() => {
    setState(prev => ({ ...prev, zipFiles: resortZips(prev.zipFiles) }))
  }, [])

  const clearZips = useCallback(() => {
    platform.release?.(state.zipFiles.map(z => z.path))
    // 아웃풋 설정은 남긴다 — 목록만 비우고 다시 담는 흐름이 자연스럽다
    setState(prev => ({
      ...prev, zipFiles: [], skipped: [], duplicates: [], status: 'idle', scanError: null,
    }))
  }, [state.zipFiles])

  const reset = useCallback(() => {
    platform.release?.(state.zipFiles.map(z => z.path))
    setState(INITIAL_STATE)
  }, [state.zipFiles])

  return {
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
  }
}
