import fs from 'fs'
import path from 'path'

export interface DevRuntimeConfig {
  impurityThresholdPct: number
  confidence: number
  imgsz: 640 | 1280
  maxDet: number
  defaultBatchMassG: number
}

export const DEFAULT_DEV_CONFIG: DevRuntimeConfig = {
  impurityThresholdPct: 0.2,
  confidence: 0.25,
  imgsz: 1280,
  maxDet: 3000,
  defaultBatchMassG: 100,
}

function configFile(): string {
  return process.env.SALTFINE_DEV_CONFIG || path.resolve(process.cwd(), 'data', 'dev_config.json')
}

export function getDevConfig(): DevRuntimeConfig {
  const file = configFile()
  if (!fs.existsSync(file)) return { ...DEFAULT_DEV_CONFIG }
  try {
    const raw = JSON.parse(fs.readFileSync(file, 'utf8'))
    return validateDevConfig(raw)
  } catch {
    return { ...DEFAULT_DEV_CONFIG }
  }
}

export function validateDevConfig(input: Partial<DevRuntimeConfig>): DevRuntimeConfig {
  const threshold = Number(input.impurityThresholdPct ?? DEFAULT_DEV_CONFIG.impurityThresholdPct)
  const conf = Number(input.confidence ?? DEFAULT_DEV_CONFIG.confidence)
  const imgsz = Number(input.imgsz ?? DEFAULT_DEV_CONFIG.imgsz) === 640 ? 640 : 1280
  const maxDet = Number(input.maxDet ?? DEFAULT_DEV_CONFIG.maxDet)
  const mass = Number(input.defaultBatchMassG ?? DEFAULT_DEV_CONFIG.defaultBatchMassG)

  if (!Number.isFinite(threshold) || threshold <= 0 || threshold > 10) {
    throw new Error('Impurity threshold must be between 0.01 and 10.00%.')
  }
  if (!Number.isFinite(conf) || conf < 0.05 || conf > 0.95) {
    throw new Error('YOLOv8 confidence must be between 0.05 and 0.95.')
  }
  if (!Number.isFinite(maxDet) || maxDet < 100 || maxDet > 10000) {
    throw new Error('Max detections must be between 100 and 10000.')
  }
  if (!Number.isFinite(mass) || mass <= 0 || mass > 100000) {
    throw new Error('Default batch mass must be between 1 and 100000 g.')
  }

  return {
    impurityThresholdPct: Number(threshold.toFixed(2)),
    confidence: Number(conf.toFixed(2)),
    imgsz,
    maxDet: Math.round(maxDet),
    defaultBatchMassG: Number(mass.toFixed(1)),
  }
}

export function saveDevConfig(input: Partial<DevRuntimeConfig>): DevRuntimeConfig {
  const next = validateDevConfig({ ...getDevConfig(), ...input })
  const file = configFile()
  fs.mkdirSync(path.dirname(file), { recursive: true })
  const tmp = `${file}.tmp`
  fs.writeFileSync(tmp, JSON.stringify(next, null, 2) + '\n')
  fs.renameSync(tmp, file)
  return next
}
