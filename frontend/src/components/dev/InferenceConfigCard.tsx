import { useEffect, useState } from 'react'
import { Save, Sliders } from 'lucide-react'
import Button from '../ui/Button'
import Card from '../ui/Card'
import { Field, inputClass } from '../ui/Field'
import { useToast } from '../ui/Toast'
import { saveDevConfig, type DevRuntimeConfig } from '../../services/devApi'

export interface InferenceConfigCardProps {
  initialConfig?: DevRuntimeConfig
}

const FALLBACK_CONFIG: DevRuntimeConfig = {
  impurityThresholdPct: 0.2,
  confidence: 0.25,
  imgsz: 1280,
  maxDet: 3000,
  defaultBatchMassG: 100,
}

export default function InferenceConfigCard({ initialConfig }: InferenceConfigCardProps) {
  const showToast = useToast()
  const [cfg, setCfg] = useState<DevRuntimeConfig>(initialConfig ?? FALLBACK_CONFIG)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (initialConfig) setCfg(initialConfig)
  }, [initialConfig])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setSaving(true)
    try {
      const saved = await saveDevConfig(cfg)
      setCfg(saved)
      showToast('Inference & grading configuration saved')
    } catch (err) {
      showToast((err as Error).message, { tone: 'error' })
    } finally {
      setSaving(false)
    }
  }

  return (
    <Card title="Inference & Grading Configuration">
      <form onSubmit={handleSubmit} className="space-y-3">
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Impurity Threshold (%)">
            {(id) => (
              <input
                id={id}
                type="number"
                step="0.01"
                min={0.01}
                max={10}
                className={inputClass}
                value={cfg.impurityThresholdPct}
                onChange={(e) => setCfg({ ...cfg, impurityThresholdPct: Number(e.target.value) })}
              />
            )}
          </Field>
          <Field label="YOLOv8 Confidence">
            {(id) => (
              <input
                id={id}
                type="number"
                step="0.05"
                min={0.05}
                max={0.95}
                className={inputClass}
                value={cfg.confidence}
                onChange={(e) => setCfg({ ...cfg, confidence: Number(e.target.value) })}
              />
            )}
          </Field>
          <Field label="Inference Image Size">
            {(id) => (
              <select
                id={id}
                className={inputClass}
                value={cfg.imgsz}
                onChange={(e) => setCfg({ ...cfg, imgsz: Number(e.target.value) === 640 ? 640 : 1280 })}
              >
                <option value={1280}>1280 × 1280 (Recommended)</option>
                <option value={640}>640 × 640 (Faster)</option>
              </select>
            )}
          </Field>
          <Field label="Max Detections">
            {(id) => (
              <input
                id={id}
                type="number"
                min={100}
                max={10000}
                step={100}
                className={inputClass}
                value={cfg.maxDet}
                onChange={(e) => setCfg({ ...cfg, maxDet: Number(e.target.value) })}
              />
            )}
          </Field>
          <Field label="Default Batch Mass (g)">
            {(id) => (
              <input
                id={id}
                type="number"
                step="0.5"
                min={1}
                max={100000}
                className={inputClass}
                value={cfg.defaultBatchMassG}
                onChange={(e) => setCfg({ ...cfg, defaultBatchMassG: Number(e.target.value) })}
              />
            )}
          </Field>
        </div>

        <div className="pt-1">
          <Button type="submit" variant="primary" size="sm" icon={Save} disabled={saving}>
            {saving ? 'Saving…' : 'Save Inference Settings'}
          </Button>
        </div>
        <p className="flex items-center gap-1.5 text-xs text-ink-500">
          <Sliders className="size-3.5" aria-hidden="true" />
          Applied immediately to <code>predict.py</code> on uploads and camera triggers.
        </p>
      </form>
    </Card>
  )
}
