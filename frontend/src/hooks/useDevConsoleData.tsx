import React, { createContext, useCallback, useContext, useEffect, useState } from 'react'
import { useToast } from '../components/ui/Toast'
import {
  getDevDataset,
  getDevModels,
  getDevStatus,
  listDevJobs,
  listDevUsers,
  startDevJob,
  type DevDatasetInfo,
  type DevJob,
  type DevJobType,
  type DevModelsInfo,
  type DevStatus,
  type DevUserAccount,
} from '../services/devApi'

export interface DevConsoleContextValue {
  status: DevStatus | null
  dataset: DevDatasetInfo | null
  models: DevModelsInfo | null
  jobs: DevJob[]
  users: DevUserAccount[]
  loading: boolean
  loadError: string | null
  hasRunningJob: boolean
  busyAction: string | null
  setBusyAction: (action: string | null) => void
  refreshAll: () => Promise<void>
  launchJob: (type: DevJobType, params?: Record<string, unknown>) => Promise<void>
}

const DevConsoleContext = createContext<DevConsoleContextValue | null>(null)

export function DevConsoleProvider({ children }: { children: React.ReactNode }) {
  const showToast = useToast()
  const [status, setStatus] = useState<DevStatus | null>(null)
  const [dataset, setDataset] = useState<DevDatasetInfo | null>(null)
  const [models, setModels] = useState<DevModelsInfo | null>(null)
  const [jobs, setJobs] = useState<DevJob[]>([])
  const [users, setUsers] = useState<DevUserAccount[]>([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [busyAction, setBusyAction] = useState<string | null>(null)

  const refreshAll = useCallback(async () => {
    try {
      const [st, ds, md, jb, us] = await Promise.all([
        getDevStatus(),
        getDevDataset(),
        getDevModels(),
        listDevJobs(),
        listDevUsers(),
      ])
      setStatus(st)
      setDataset(ds)
      setModels(md)
      setJobs(jb)
      setUsers(us)
      setLoadError(null)
    } catch (err) {
      setLoadError((err as Error).message || 'Failed to load Dev Dashboard state')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    refreshAll()
  }, [refreshAll])

  const hasRunningJob = jobs.some((j) => j.status === 'running')

  useEffect(() => {
    if (!hasRunningJob) return
    const timer = setInterval(async () => {
      try {
        const nextJobs = await listDevJobs()
        setJobs(nextJobs)
        if (!nextJobs.some((j) => j.status === 'running')) {
          refreshAll()
        }
      } catch {
        /* ignore transient poll error */
      }
    }, 1500)
    return () => clearInterval(timer)
  }, [hasRunningJob, refreshAll])

  const launchJob = useCallback(
    async (type: DevJobType, params: Record<string, unknown> = {}) => {
      setBusyAction(type)
      try {
        const job = await startDevJob(type, params)
        setJobs((prev) => [job, ...prev.filter((j) => j.id !== job.id)])
        showToast(`Started: ${job.label}`)
      } catch (err) {
        showToast((err as Error).message, { tone: 'error' })
      } finally {
        setBusyAction(null)
      }
    },
    [showToast]
  )

  return (
    <DevConsoleContext.Provider
      value={{
        status,
        dataset,
        models,
        jobs,
        users,
        loading,
        loadError,
        hasRunningJob,
        busyAction,
        setBusyAction,
        refreshAll,
        launchJob,
      }}
    >
      {children}
    </DevConsoleContext.Provider>
  )
}

export function useDevConsoleData(): DevConsoleContextValue {
  const ctx = useContext(DevConsoleContext)
  if (!ctx) throw new Error('useDevConsoleData must be used inside <DevConsoleProvider>')
  return ctx
}
