import DatasetPipelineCard from '../../components/dev/DatasetPipelineCard'
import JobOutputCard from '../../components/dev/JobOutputCard'
import { useDevConsoleData } from '../../hooks/useDevConsoleData'

export default function DevDatasetPage() {
  const { dataset, status, jobs, hasRunningJob, launchJob, refreshAll } = useDevConsoleData()
  return (
    <div className="grid gap-5 xl:grid-cols-12">
      <div className="xl:col-span-7">
        <DatasetPipelineCard
          dataset={dataset}
          reviewServer={status?.reviewServer}
          disabled={hasRunningJob}
          onLaunchJob={launchJob}
          onRefresh={refreshAll}
        />
      </div>
      <div className="xl:col-span-5">
        <JobOutputCard jobs={jobs} onRefresh={refreshAll} />
      </div>
    </div>
  )
}
