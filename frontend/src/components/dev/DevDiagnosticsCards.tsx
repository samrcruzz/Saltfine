import { Cpu, Database, RefreshCw, Trash2, Wrench } from 'lucide-react'
import Button from '../ui/Button'
import Card from '../ui/Card'
import { useToast } from '../ui/Toast'
import { clearUploads, resetTestRecords, type DevStatus } from '../../services/devApi'

export interface DevDiagnosticsCardsProps {
  status: DevStatus | null
  onRefresh: () => void
}

export default function DevDiagnosticsCards({ status, onRefresh }: DevDiagnosticsCardsProps) {
  const showToast = useToast()
  const pythonReady = Boolean(status?.python.packages.ultralytics && status?.python.packages.cv2)

  return (
    <Card
      title="Developer Environment & Diagnostics"
      action={
        <Button variant="secondary" size="sm" icon={RefreshCw} onClick={onRefresh}>
          Refresh
        </Button>
      }
    >
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-lg border border-line bg-canvas p-3.5">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-ink-500">
            <Cpu className="size-3.5" aria-hidden="true" />
            Python &amp; ML Runtime
          </div>
          <p className="mt-1.5 break-all font-mono text-xs text-ink-800">
            {status?.python.pythonCommand ?? 'No Python found'}
          </p>
          <div className="mt-2 flex flex-wrap gap-1.5 text-[0.72rem]">
            {Object.entries(status?.python.packages ?? {}).map(([pkg, ver]) => (
              <span
                key={pkg}
                className={`rounded px-1.5 py-0.5 font-mono ${
                  ver ? 'bg-emerald-500/15 text-emerald-700' : 'bg-rose-500/15 text-rose-700'
                }`}
              >
                {pkg}: {ver ?? 'missing'}
              </span>
            ))}
          </div>
          <p className="mt-2 text-xs text-ink-500">
            Device: {status?.python.cudaAvailable ? `CUDA (${status.python.gpuName})` : 'CPU mode'}
          </p>
        </div>

        <div className="rounded-lg border border-line bg-canvas p-3.5">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-ink-500">
            <Wrench className="size-3.5" aria-hidden="true" />
            Live YOLOv8 Weights
          </div>
          <p className="mt-1.5 text-sm font-semibold text-ink-900">
            {status?.liveModel.exists ? `saltfine_yolov8.pt (${status.liveModel.sizeMb} MB)` : 'Weights missing'}
          </p>
          <p className="mt-1 font-mono text-xs text-ink-500">SHA: {status?.liveModel.sha ?? '—'}</p>
          <p className="mt-1 text-xs text-ink-500">
            ONNX: {status?.onnxModel.exists ? `${status.onnxModel.sizeMb} MB` : 'Not exported yet'}
          </p>
        </div>

        <div className="rounded-lg border border-line bg-canvas p-3.5">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-ink-500">
            <Database className="size-3.5" aria-hidden="true" />
            Storage &amp; Inbox
          </div>
          <p className="mt-1.5 text-sm font-semibold text-ink-900">
            DB: {status?.database === 'postgresql' ? 'PostgreSQL connected' : 'In-memory fallback'}
          </p>
          <p className="mt-1 text-xs text-ink-500">
            Staged uploads: {status?.uploads.count ?? 0} files ({status?.uploads.sizeMb ?? 0} MB)
          </p>
          <p className="mt-1 text-xs text-ink-500">Camera inbox waiting: {status?.cameraInbox.waiting ?? 0}</p>
        </div>

        <div className="rounded-lg border border-line bg-canvas p-3.5">
          <div className="text-xs font-semibold uppercase tracking-wider text-ink-500">Maintenance Actions</div>
          <div className="mt-2.5 flex flex-wrap gap-2">
            <Button
              variant="secondary"
              size="sm"
              icon={Trash2}
              onClick={async () => {
                const res = await clearUploads()
                showToast(`Removed ${res.removed} staged upload files`)
                onRefresh()
              }}
            >
              Clear Uploads
            </Button>
            <Button
              variant="secondary"
              size="sm"
              icon={Trash2}
              onClick={async () => {
                await resetTestRecords()
                showToast('Test/demo records cleared')
                onRefresh()
              }}
            >
              Clear Test Records
            </Button>
          </div>
        </div>
      </div>

      {!pythonReady && (
        <p className="mt-3 rounded-lg border border-amber-500/30 bg-amber-500/10 px-3.5 py-2.5 text-xs text-amber-800">
          YOLOv8 training &amp; inference packages (<code>ultralytics</code>, <code>cv2</code>) are not installed in the
          detected Python environment. Set up <code>ml_service/.venv</code> (see <code>SETUP.md</code>) to run
          training, pre-labeling, or augmentation jobs.
        </p>
      )}
    </Card>
  )
}
