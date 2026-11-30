import { CheckCircle2, History, RotateCcw } from 'lucide-react'
import Button from '../ui/Button'
import Card from '../ui/Card'
import { useToast } from '../ui/Toast'
import { promoteModelRun, rollbackModelVersion, type DevModelsInfo } from '../../services/devApi'

export interface ModelVersionsCardProps {
  models: DevModelsInfo | null
  onRefresh: () => void
}

export default function ModelVersionsCard({ models, onRefresh }: ModelVersionsCardProps) {
  const showToast = useToast()

  return (
    <Card title="Model Versions & Candidate Runs">
      <div className="space-y-5">
        <div>
          <h3 className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-ink-500">
            <History className="size-3.5" aria-hidden="true" />
            Archived Versions (Rollback)
          </h3>
          <div className="overflow-x-auto rounded-lg border border-line">
            <table className="w-full text-left text-xs">
              <thead className="bg-canvas text-ink-500">
                <tr>
                  <th className="px-3 py-2 font-semibold">Version</th>
                  <th className="px-3 py-2 font-semibold">SHA</th>
                  <th className="px-3 py-2 font-semibold">Note</th>
                  <th className="px-3 py-2 text-right font-semibold">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {(models?.versions ?? []).length === 0 ? (
                  <tr>
                    <td colSpan={4} className="px-3 py-3 text-center text-ink-500">
                      No archived versions yet.
                    </td>
                  </tr>
                ) : (
                  models!.versions.map((v) => {
                    const isLive = v.sha === models?.liveModel.sha
                    return (
                      <tr key={v.version}>
                        <td className="px-3 py-2 font-mono font-semibold text-ink-900">
                          {v.version} {isLive && <span className="ml-1 text-emerald-600">(live)</span>}
                        </td>
                        <td className="px-3 py-2 font-mono text-ink-500">{v.sha}</td>
                        <td className="px-3 py-2 text-ink-600">{v.note}</td>
                        <td className="px-3 py-2 text-right">
                          <Button
                            variant="secondary"
                            size="sm"
                            icon={RotateCcw}
                            disabled={isLive}
                            onClick={async () => {
                              try {
                                await rollbackModelVersion(v.version)
                                showToast(`Restored ${v.version} as live model`)
                                onRefresh()
                              } catch (err) {
                                showToast((err as Error).message, { tone: 'error' })
                              }
                            }}
                          >
                            Restore
                          </Button>
                        </td>
                      </tr>
                    )
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>

        <div>
          <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-ink-500">Candidate Training Runs</h3>
          {(models?.runs ?? []).length === 0 ? (
            <p className="rounded-lg border border-line bg-canvas px-3 py-3 text-xs text-ink-500">
              No candidate runs in <code>ml_service/runs/</code> yet.
            </p>
          ) : (
            <div className="space-y-2">
              {models!.runs.map((run) => (
                <div
                  key={run.name}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-line bg-canvas px-3 py-2 text-xs"
                >
                  <div>
                    <span className="font-mono font-semibold text-ink-900">{run.name}</span>
                    {run.compare && (
                      <p className="mt-0.5 text-ink-600">
                        {run.compare.promote ? 'Recommend promote' : 'Keep live'} — {run.compare.reason}
                      </p>
                    )}
                  </div>
                  <Button
                    variant={run.compare?.promote ? 'primary' : 'secondary'}
                    size="sm"
                    icon={CheckCircle2}
                    disabled={!run.hasBestWeights}
                    onClick={async () => {
                      try {
                        await promoteModelRun(run.name, !run.compare?.promote)
                        showToast(`Promoted ${run.name} to live model`)
                        onRefresh()
                      } catch (err) {
                        showToast((err as Error).message, { tone: 'error' })
                      }
                    }}
                  >
                    Promote
                  </Button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </Card>
  )
}
