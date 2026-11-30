import { useState } from 'react'
import { Play } from 'lucide-react'
import Button from '../ui/Button'
import Card from '../ui/Card'
import { Field, inputClass } from '../ui/Field'
import type { DevJobType } from '../../services/devApi'

export interface TrainingFormCardProps {
  disabled: boolean
  onLaunchJob: (type: DevJobType, params?: Record<string, unknown>) => Promise<void>
}

export default function TrainingFormCard({ disabled, onLaunchJob }: TrainingFormCardProps) {
  const [epochs, setEpochs] = useState('25')
  const [imgsz, setImgsz] = useState<'640' | '1280'>('640')
  const [batch, setBatch] = useState('8')
  const [lr0, setLr0] = useState('0.0003')
  const [device, setDevice] = useState<'auto' | 'cpu' | '0'>('auto')
  const [scratchModel, setScratchModel] = useState<'yolov8n.pt' | 'yolov8s.pt' | 'yolov8m.pt'>('yolov8n.pt')

  return (
    <Card title="Model Training & Fine-Tuning">
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Epochs">
          {(id) => (
            <input
              id={id}
              type="number"
              min={1}
              max={300}
              className={inputClass}
              value={epochs}
              onChange={(e) => setEpochs(e.target.value)}
            />
          )}
        </Field>
        <Field label="Image Size">
          {(id) => (
            <select
              id={id}
              className={inputClass}
              value={imgsz}
              onChange={(e) => setImgsz(e.target.value === '1280' ? '1280' : '640')}
            >
              <option value="640">640 × 640 (Fast)</option>
              <option value="1280">1280 × 1280 (High detail)</option>
            </select>
          )}
        </Field>
        <Field label="Batch Size">
          {(id) => (
            <input
              id={id}
              type="number"
              min={1}
              max={64}
              className={inputClass}
              value={batch}
              onChange={(e) => setBatch(e.target.value)}
            />
          )}
        </Field>
        <Field label="Fine-Tune LR (lr0)">
          {(id) => (
            <input
              id={id}
              type="number"
              step="0.0001"
              className={inputClass}
              value={lr0}
              onChange={(e) => setLr0(e.target.value)}
            />
          )}
        </Field>
        <Field label="Compute Device">
          {(id) => (
            <select
              id={id}
              className={inputClass}
              value={device}
              onChange={(e) => setDevice(e.target.value as 'auto' | 'cpu' | '0')}
            >
              <option value="auto">Auto (GPU if available)</option>
              <option value="cpu">CPU</option>
              <option value="0">GPU (cuda:0)</option>
            </select>
          )}
        </Field>
        <Field label="Base Weights (Train From Scratch)">
          {(id) => (
            <select
              id={id}
              className={inputClass}
              value={scratchModel}
              onChange={(e) => setScratchModel(e.target.value as 'yolov8n.pt' | 'yolov8s.pt' | 'yolov8m.pt')}
            >
              <option value="yolov8n.pt">YOLOv8n (~3.1M params)</option>
              <option value="yolov8s.pt">YOLOv8s</option>
              <option value="yolov8m.pt">YOLOv8m</option>
            </select>
          )}
        </Field>
      </div>

      <div className="mt-4 flex flex-wrap gap-2.5">
        <Button
          variant="primary"
          size="sm"
          icon={Play}
          disabled={disabled}
          onClick={() =>
            onLaunchJob('finetune', {
              epochs: Number(epochs),
              imgsz: Number(imgsz),
              batch: Number(batch),
              lr0: Number(lr0),
              device: device === 'auto' ? undefined : device,
            })
          }
        >
          Fine-Tune Live Model
        </Button>
        <Button
          variant="secondary"
          size="sm"
          icon={Play}
          disabled={disabled}
          onClick={() =>
            onLaunchJob('train', {
              model: scratchModel,
              epochs: Number(epochs),
              imgsz: Number(imgsz),
              batch: Number(batch),
              device: device === 'auto' ? undefined : device,
            })
          }
        >
          Train From Scratch
        </Button>
        <Button
          variant="secondary"
          size="sm"
          disabled={disabled}
          onClick={() => onLaunchJob('export-onnx', { imgsz: Number(imgsz) })}
        >
          Export ONNX
        </Button>
      </div>
    </Card>
  )
}
