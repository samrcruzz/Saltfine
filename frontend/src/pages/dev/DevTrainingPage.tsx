import JobOutputCard from '../../components/dev/JobOutputCard'
import TrainingFormCard from '../../components/dev/TrainingFormCard'
import { useDevConsoleData } from '../../hooks/useDevConsoleData'

export default function DevTrainingPage() {
  const { jobs, hasRunningJob, busyAction, launchJob, refreshAll } = useDevConsoleData()
  return (
    <div className="grid gap-5 xl:grid-cols-12">
      <div className="xl:col-span-6">
        <TrainingFormCard disabled={hasRunningJob || busyAction !== null} onLaunchJob={launchJob} />
      </div>
      <div className="xl:col-span-6">
        <JobOutputCard jobs={jobs} onRefresh={refreshAll} />
      </div>
    </div>
  )
}
