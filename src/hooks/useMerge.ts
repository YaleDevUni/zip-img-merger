import { useState, useEffect, useCallback } from 'react'
import type { ZipFileInfo, MergeOptions, MergeResult, MergeProgress } from '../types/index'

function deriveOutputFileName(zipFiles: ZipFileInfo[]): string {
  if (zipFiles.length === 0) return 'merged.zip'
  const base = zipFiles[0].name.replace(/\.zip$/i, '')
  const stripped = base.replace(/[\s_\-]*\d+$/, '') || base
  return stripped + '_merged.zip'
}

interface MergeState {
  folderPath: string
  zipFiles: ZipFileInfo[]
  deleteOriginals: boolean
  outputPath: string
  outputFileName: string
  progress: MergeProgress | null
  status: 'idle' | 'scanning' | 'ready' | 'merging' | 'done' | 'error'
  result: MergeResult | null
  error: string | null
}

export function useMerge() {
  const [state, setState] = useState<MergeState>({
    folderPath: '',
    zipFiles: [],
    deleteOriginals: true,
    outputPath: '',
    outputFileName: 'merged.zip',
    progress: null,
    status: 'idle',
    result: null,
    error: null,
  })

  useEffect(() => {
    const unsubscribe = window.electronAPI.onMergeProgress((progress) => {
      setState(prev => ({ ...prev, progress }))
    })
    return unsubscribe
  }, [])

  const setFolderPath = useCallback(async (folderPath: string) => {
    if (!folderPath.trim()) return
    setState(prev => ({ ...prev, folderPath, status: 'scanning', zipFiles: [], error: null }))
    try {
      const zipFiles = await window.electronAPI.scanFolder(folderPath)
      setState(prev => ({
        ...prev,
        zipFiles,
        outputPath: folderPath,
        outputFileName: deriveOutputFileName(zipFiles),
        status: zipFiles.length > 0 ? 'ready' : 'idle',
        error: zipFiles.length === 0
          ? '번호로 끝나는 ZIP 파일을 찾지 못했습니다.'
          : null,
      }))
    } catch (e) {
      setState(prev => ({ ...prev, status: 'error', error: String(e) }))
    }
  }, [])

  const setDeleteOriginals = useCallback((value: boolean) => {
    setState(prev => ({ ...prev, deleteOriginals: value }))
  }, [])

  const setOutputPath = useCallback((outputPath: string) => {
    setState(prev => ({ ...prev, outputPath }))
  }, [])

  const setOutputFileName = useCallback((outputFileName: string) => {
    setState(prev => ({ ...prev, outputFileName }))
  }, [])

  const merge = useCallback(async () => {
    const options: MergeOptions = {
      folderPath: state.folderPath,
      zipFiles: state.zipFiles,
      deleteOriginals: state.deleteOriginals,
      outputPath: state.outputPath,
      outputFileName: state.outputFileName,
    }
    setState(prev => ({ ...prev, status: 'merging', progress: null, error: null }))
    try {
      const result = await window.electronAPI.mergeZips(options)
      setState(prev => ({
        ...prev,
        status: result.success ? 'done' : 'error',
        result,
        error: result.error ?? null,
      }))
    } catch (e) {
      setState(prev => ({ ...prev, status: 'error', error: String(e) }))
    }
  }, [state.folderPath, state.zipFiles, state.deleteOriginals, state.outputPath, state.outputFileName])

  const removeZip = useCallback((filePath: string) => {
    setState(prev => {
      const zipFiles = prev.zipFiles.filter(z => z.path !== filePath)
      return { ...prev, zipFiles, status: zipFiles.length > 0 ? 'ready' : 'idle' }
    })
  }, [])

  const reorderZips = useCallback((zipFiles: ZipFileInfo[]) => {
    setState(prev => ({ ...prev, zipFiles }))
  }, [])

  const reset = useCallback(() => {
    setState({
      folderPath: '',
      zipFiles: [],
      deleteOriginals: true,
      outputPath: '',
      outputFileName: 'merged.zip',
      progress: null,
      status: 'idle',
      result: null,
      error: null,
    })
  }, [])

  return { state, setFolderPath, setDeleteOriginals, setOutputPath, setOutputFileName, reorderZips, removeZip, merge, reset }
}
