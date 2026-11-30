import { useEffect, useState } from 'react'
import { ExternalLink, FolderGit2 } from 'lucide-react'
import Button from '../ui/Button'
import Card from '../ui/Card'
import { Field, inputClass } from '../ui/Field'
import { useToast } from '../ui/Toast'
import {
  startReviewServer,
  stopReviewServer,
  type DevDatasetInfo,
  type DevJobType,
  type DevStatus,
} from '../../services/devApi'

export interface DatasetPipelineCardProps {
  dataset: DevDatasetInfo | null
  reviewServer?: DevStatus['reviewServer']
  disabled: boolean
  onLaunchJob: (type: DevJobType, params?: Record<string, unknown>) => Promise<void>
  onRefresh: () => void
}

export default function DatasetPipelineCard({
  dataset,
  reviewServer,
  disabled,
  onLaunchJob,
  onRefresh,
}: DatasetPipelineCardProps) {
  const showToast = useToast()
  const [selectedBatch, setSelectedBatch] = useState('batch-1')
  const [augCount, setAugCount] = useState('50')

  useEffect(() => {
    if (dataset?.batches.length && !dataset.batches.some((b) => b.name === selectedBatch)) {
      setSelectedBatch(dataset.batches[0].name)
    }
  }, [dataset, selectedBatch])

  return (
    <Card title="Dataset, Augmentation & Review Pipeline">
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-ink-600">
          <span>
            Fixed Holdout (Validation):{' '}
            <strong className="font-mono text-ink-900">{dataset?.holdout.join(', ') || 'None'}</strong>
          </span>
          {dataset?.split && (
            <span className="font-mono">
              Split: {dataset.split.trainImages} train / {dataset.split.valImages} val
            </span>
          )}
        </div>

        <div className="overflow-x-auto rounded-lg border border-line">
          <table className="w-full text-left text-xs">
            <thead className="bg-canvas text-ink-500">
              <tr>
                <th className="px-3 py-2 font-semibold">Batch</th>
                <th className="px-3 py-2 font-semibold">Originals</th>
                <th className="px-3 py-2 font-semibold">Boxes</th>
                <th className="px-3 py-2 font-semibold">Augmented (Imp / Pure)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {(dataset?.batches ?? []).map((b) => (
                <tr key={b.name}>
                  <td className="px-3 py-2 font-mono font-semibold text-ink-900">{b.name}</td>
                  <td className="px-3 py-2 font-mono">{b.originalsCount}</td>
                  <td className="px-3 py-2 font-mono">{b.handImpurityBoxes}</td>
                  <td className="px-3 py-2 font-mono">
                    {b.augmentedWithImpurities} / {b.augmentedWithoutImpurities}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Target Batch">
            {(id) => (
              <select
                id={id}
                className={inputClass}
                value={selectedBatch}
                onChange={(e) => setSelectedBatch(e.target.value)}
              >
                {(dataset?.batches ?? []).map((b) => (
                  <option key={b.name} value={b.name}>
                    {b.name}
                  </option>
                ))}
              </select>
            )}
          </Field>
          <Field label="Augment Images Per Class">
            {(id) => (
              <input
                id={id}
                type="number"
                min={5}
                max={500}
                className={inputClass}
                value={augCount}
                onChange={(e) => setAugCount(e.target.value)}
              />
            )}
          </Field>
        </div>

        <div className="flex flex-wrap gap-2">
          <Button
            variant="secondary"
            size="sm"
            icon={FolderGit2}
            disabled={disabled}
            onClick={() => onLaunchJob('prelabel', { batch: selectedBatch, fromJson: true })}
          >
            Rebuild Labels (from JSON)
          </Button>
          <Button
            variant="secondary"
            size="sm"
            disabled={disabled}
            onClick={() => onLaunchJob('augment', { batch: selectedBatch, count: Number(augCount) })}
          >
            Augment ({augCount}+{augCount})
          </Button>
          <Button variant="secondary" size="sm" disabled={disabled} onClick={() => onLaunchJob('split')}>
            Rebuild Split
          </Button>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-line bg-canvas px-3.5 py-2.5 text-xs">
          <span>
            Annotation Reviewer:{' '}
            <strong className={reviewServer?.running ? 'text-emerald-600' : 'text-ink-600'}>
              {reviewServer?.running ? `Running (${reviewServer.batch})` : 'Stopped'}
            </strong>
          </span>
          <div className="flex flex-wrap gap-2">
            {reviewServer?.running ? (
              <>
                <a
                  href={reviewServer.url}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 rounded-md bg-navy-900 px-2.5 py-1.5 font-semibold text-white hover:bg-navy-800"
                >
                  Open Reviewer
                  <ExternalLink className="size-3" aria-hidden="true" />
                </a>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={async () => {
                    await stopReviewServer()
                    onRefresh()
                  }}
                >
                  Stop Reviewer
                </Button>
              </>
            ) : (
              <Button
                variant="secondary"
                size="sm"
                onClick={async () => {
                  try {
                    await startReviewServer(selectedBatch)
                    showToast('Annotation reviewer started on http://127.0.0.1:8765')
                    onRefresh()
                  } catch (err) {
                    showToast((err as Error).message, { tone: 'error' })
                  }
                }}
              >
                Launch Reviewer
              </Button>
            )}
          </div>
        </div>
      </div>
    </Card>
  )
}
