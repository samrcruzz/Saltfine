import { API_BASE_URL } from '../config'
import type { Role } from './auth'

export interface DevRuntimeConfig {
  impurityThresholdPct: number
  confidence: number
  imgsz: 640 | 1280
  maxDet: number
  defaultBatchMassG: number
}

export interface ModelFileInfo {
  exists: boolean
  sizeMb: number | null
  modifiedAt: string | null
  sha: string | null
}

export interface DevStatus {
  python: {
    pythonCommand: string | null
    venvExists: boolean
    packages: Record<string, string | null>
    cudaAvailable: boolean
    gpuName: string | null
  }
  database: 'postgresql' | 'memory'
  demoData: boolean
  uploads: { count: number; sizeMb: number }
  cameraInbox: { folder: string; waiting: number }
  liveModel: ModelFileInfo
  onnxModel: ModelFileInfo
  config: DevRuntimeConfig
  reviewServer: { running: boolean; batch: string | null; url: string; startedAt: string | null }
}

export interface DevDatasetInfo {
  holdout: string[]
  batches: Array<{
    name: string
    originalsCount: number
    imagesCount: number
    handImpurityBoxes: number
    augmentedWithImpurities: number
    augmentedWithoutImpurities: number
  }>
  split: { trainImages: number; valImages: number } | null
}

export interface DevModelsInfo {
  liveModel: ModelFileInfo
  onnxModel: ModelFileInfo
  versions: Array<{ version: string; file: string; sha: string; archived: string; note: string }>
  runs: Array<{
    name: string
    hasBestWeights: boolean
    modifiedAt: string
    compare: {
      live: Record<string, number>
      candidate: Record<string, number>
      promote: boolean
      reason: string
    } | null
  }>
}

export type DevJobType = 'finetune' | 'train' | 'prelabel' | 'augment' | 'split' | 'export-onnx'

export interface DevJob {
  id: string
  type: DevJobType
  label: string
  command: string
  status: 'running' | 'succeeded' | 'failed' | 'cancelled'
  startedAt: string
  finishedAt?: string
  exitCode?: number | null
  logs: string[]
}

export interface DevUserAccount {
  username: string
  role: Role
  createdAt: string
}

async function devFetch<T>(path: string, init: RequestInit = {}): Promise<T> {
  const res = await fetch(`${API_BASE_URL}${path}`, {
    ...init,
    credentials: 'include',
    headers: {
      Accept: 'application/json',
      ...(init.body ? { 'Content-Type': 'application/json' } : {}),
      ...(init.headers || {}),
    },
  })
  const text = await res.text()
  let parsed: unknown = null
  try {
    parsed = text ? JSON.parse(text) : null
  } catch {
    parsed = null
  }
  if (!res.ok) {
    const errMsg =
      parsed && typeof parsed === 'object' && 'error' in parsed
        ? String((parsed as { error: unknown }).error)
        : `Request failed (${res.status})`
    throw new Error(errMsg)
  }
  return parsed as T
}

export const getDevStatus = () => devFetch<DevStatus>('/api/dev/status')
export const saveDevConfig = (cfg: Partial<DevRuntimeConfig>) =>
  devFetch<DevRuntimeConfig>('/api/dev/config', { method: 'PUT', body: JSON.stringify(cfg) })
export const getDevDataset = () => devFetch<DevDatasetInfo>('/api/dev/dataset')
export const getDevModels = () => devFetch<DevModelsInfo>('/api/dev/models')
export const listDevJobs = () => devFetch<DevJob[]>('/api/dev/jobs')
export const startDevJob = (type: DevJobType, params: Record<string, unknown> = {}) =>
  devFetch<DevJob>('/api/dev/jobs/start', { method: 'POST', body: JSON.stringify({ type, params }) })
export const cancelDevJob = (id: string) => devFetch<DevJob>(`/api/dev/jobs/${encodeURIComponent(id)}/cancel`, { method: 'POST' })
export const promoteModelRun = (run: string, force = false) =>
  devFetch<{ ok: boolean; output: string }>('/api/dev/models/promote', {
    method: 'POST',
    body: JSON.stringify({ run, force }),
  })
export const rollbackModelVersion = (version: string) =>
  devFetch<{ ok: boolean; output: string }>('/api/dev/models/rollback', {
    method: 'POST',
    body: JSON.stringify({ version }),
  })
export const startReviewServer = (batch: string) =>
  devFetch<{ running: boolean; batch: string | null; url: string }>('/api/dev/review/start', {
    method: 'POST',
    body: JSON.stringify({ batch }),
  })
export const stopReviewServer = () =>
  devFetch<{ running: boolean; batch: string | null; url: string }>('/api/dev/review/stop', { method: 'POST' })
export const clearUploads = () => devFetch<{ removed: number }>('/api/dev/uploads/clear', { method: 'POST' })
export const resetTestRecords = () => devFetch<{ success: boolean; message: string }>('/api/records/reset-test-data', { method: 'POST' })
export const listDevUsers = () => devFetch<DevUserAccount[]>('/api/dev/users')
export const createDevUser = (username: string, role: Role, password: string) =>
  devFetch<DevUserAccount>('/api/dev/users', { method: 'POST', body: JSON.stringify({ username, role, password }) })
export const updateDevUser = (username: string, patch: { role?: Role; password?: string }) =>
  devFetch<{ ok: boolean }>(`/api/dev/users/${encodeURIComponent(username)}`, {
    method: 'PATCH',
    body: JSON.stringify(patch),
  })
export const deleteDevUser = (username: string) =>
  devFetch<{ ok: boolean }>(`/api/dev/users/${encodeURIComponent(username)}`, { method: 'DELETE' })
