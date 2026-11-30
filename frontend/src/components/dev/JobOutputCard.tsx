import { Square, Terminal } from 'lucide-react'
import Button from '../ui/Button'
import Card from '../ui/Card'
import { cancelDevJob, type DevJob } from '../../services/devApi'

const JOB_STATUS_STYLE: Record<DevJob['status'], string> = {
  running: 'bg-sky-500/15 text-sky-300 border border-sky-500/30',
  succeeded: 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30',
  failed: 'bg-rose-500/15 text-rose-300 border border-rose-500/30',
  cancelled: 'bg-amber-500/15 text-amber-300 border border-amber-500/30',
}

export interface JobOutputCardProps {
  jobs: DevJob[]
  onRefresh: () => void
}

export default function JobOutputCard({ jobs, onRefresh }: JobOutputCardProps) {
  const activeJob = jobs[0] ?? null

  return (
    <Card
      title="Live Job Output"
      action={
        activeJob?.status === 'running' ? (
          <Button
            variant="secondary"
            size="sm"
            icon={Square}
            onClick={async () => {
              await cancelDevJob(activeJob.id)
              onRefresh()
            }}
          >
            Stop Job
          </Button>
        ) : null
      }
    >
      {activeJob ? (
        <div>
          <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="inline-flex items-center gap-1.5 font-semibold text-ink-800">
              <Terminal className="size-3.5" aria-hidden="true" />
              {activeJob.label}
            </span>
            <span className={`rounded px-2 py-0.5 font-semibold uppercase ${JOB_STATUS_STYLE[activeJob.status]}`}>
              {activeJob.status}
            </span>
          </div>
          <pre className="h-64 overflow-auto rounded-lg bg-navy-900 p-3 font-mono text-[0.75rem] leading-relaxed text-slate-200">
            {activeJob.logs.join('\n') || 'Waiting for output...'}
          </pre>
        </div>
      ) : (
        <p className="py-16 text-center text-sm text-ink-500">
          No training or dataset jobs run yet in this session. Trigger any pipeline action to stream logs here.
        </p>
      )}
    </Card>
  )
}
