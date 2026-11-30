import { spawn, execFile, type ChildProcess } from 'child_process'
import fs from 'fs'
import path from 'path'

export type DevJobType = 'finetune' | 'train' | 'prelabel' | 'augment' | 'split' | 'export-onnx'
export type DevJobStatus = 'running' | 'succeeded' | 'failed' | 'cancelled'

export interface DevJob {
  id: string
  type: DevJobType
  label: string
  command: string
  status: DevJobStatus
  startedAt: string
  finishedAt?: string
  exitCode?: number | null
  logs: string[]
}

export interface PythonEnvDiagnostics {
  pythonCommand: string | null
  venvExists: boolean
  packages: Record<string, string | null>
  cudaAvailable: boolean
  gpuName: string | null
}

const MAX_LOG_LINES = 400
const MAX_JOBS = 15
const jobs: DevJob[] = []
let activeChild: { id: string; child: ChildProcess } | null = null
let reviewProcess: { batch: string; child: ChildProcess; startedAt: string } | null = null

export function resolveMlDir(): string {
  let mlDir = path.resolve(process.cwd(), 'ml_service')
  if (!fs.existsSync(path.join(mlDir, 'predict.py'))) {
    mlDir = path.resolve(process.cwd(), '..', 'ml_service')
  }
  return mlDir
}

export function resolveRepoDir(): string {
  return path.dirname(resolveMlDir())
}

export function findPythonCandidates(mlDir = resolveMlDir()): string[] {
  const venvPython =
    process.platform === 'win32'
      ? path.join(mlDir, '.venv', 'Scripts', 'python.exe')
      : path.join(mlDir, '.venv', 'bin', 'python')
  return [...(fs.existsSync(venvPython) ? [venvPython] : []), 'py', 'python']
}

export async function inspectPythonEnv(): Promise<PythonEnvDiagnostics> {
  const mlDir = resolveMlDir()
  const venvPython =
    process.platform === 'win32'
      ? path.join(mlDir, '.venv', 'Scripts', 'python.exe')
      : path.join(mlDir, '.venv', 'bin', 'python')
  const venvExists = fs.existsSync(venvPython)

  const probeScript = [
    'import json',
    'out = {"packages": {}, "cuda": False, "gpu": None}',
    'for name in ["ultralytics", "torch", "cv2", "onnx", "yaml"]:',
    '    try:',
    '        mod = __import__(name)',
    '        out["packages"][name] = getattr(mod, "__version__", "installed")',
    '    except Exception:',
    '        out["packages"][name] = None',
    'try:',
    '    import torch',
    '    out["cuda"] = bool(torch.cuda.is_available())',
    '    if out["cuda"]: out["gpu"] = torch.cuda.get_device_name(0)',
    'except Exception: pass',
    'print(json.dumps(out))',
  ].join('\n')

  for (const py of findPythonCandidates(mlDir)) {
    const parsed = await new Promise<{ packages: Record<string, string | null>; cuda: boolean; gpu: string | null } | null>(
      (resolve) => {
        execFile(py, ['-c', probeScript], { cwd: mlDir, timeout: 10_000 }, (err, stdout) => {
          if (err || !stdout) return resolve(null)
          try {
            resolve(JSON.parse(stdout.trim()))
          } catch {
            resolve(null)
          }
        })
      }
    )
    if (parsed) {
      return {
        pythonCommand: py,
        venvExists,
        packages: parsed.packages,
        cudaAvailable: parsed.cuda,
        gpuName: parsed.gpu,
      }
    }
  }

  return {
    pythonCommand: null,
    venvExists,
    packages: { ultralytics: null, torch: null, cv2: null, onnx: null, yaml: null },
    cudaAvailable: false,
    gpuName: null,
  }
}

export function listDevJobs(): DevJob[] {
  return jobs.map((j) => ({ ...j, logs: [...j.logs] }))
}

function appendLog(job: DevJob, chunk: string) {
  const lines = chunk.replace(/\r\n/g, '\n').replace(/\r/g, '\n').split('\n')
  for (const line of lines) {
    if (!line.trim()) continue
    job.logs.push(line)
    if (job.logs.length > MAX_LOG_LINES) job.logs.shift()
  }
}

function clampInt(val: unknown, fallback: number, min: number, max: number): number {
  const n = Number(val)
  if (!Number.isFinite(n)) return fallback
  return Math.min(max, Math.max(min, Math.round(n)))
}

function clampFloat(val: unknown, fallback: number, min: number, max: number): number {
  const n = Number(val)
  if (!Number.isFinite(n)) return fallback
  return Math.min(max, Math.max(min, n))
}

function safeName(val: unknown, fallback: string): string {
  const s = typeof val === 'string' ? val.trim() : ''
  return /^[a-zA-Z0-9._-]+$/.test(s) ? s : fallback
}

export async function startDevJob(
  type: DevJobType,
  params: Record<string, unknown> = {}
): Promise<DevJob> {
  if (activeChild) {
    throw new Error(`Job ${activeChild.id} is already running. Wait for it to finish or cancel it first.`)
  }

  const mlDir = resolveMlDir()
  const envDiag = await inspectPythonEnv()
  if (!envDiag.pythonCommand) {
    throw new Error('No Python interpreter found. Install Python and set up ml_service/.venv (see SETUP.md).')
  }

  let args: string[] = []
  let label = ''

  switch (type) {
    case 'finetune': {
      const epochs = clampInt(params.epochs, 25, 1, 200)
      const imgsz = Number(params.imgsz) === 1280 ? 1280 : 640
      const batch = clampInt(params.batch, 8, 1, 64)
      const lr0 = clampFloat(params.lr0, 0.0003, 0.00001, 0.05)
      args = ['pipeline.py', 'finetune', '--epochs', String(epochs), '--imgsz', String(imgsz), '--batch', String(batch), '--lr0', String(lr0)]
      if (params.device === 'cpu' || params.device === '0') {
        args.push('--device', String(params.device))
      }
      label = `Fine-Tune Live Model (${epochs} ep, ${imgsz}px)`
      break
    }
    case 'train': {
      const baseModel = ['yolov8n.pt', 'yolov8s.pt', 'yolov8m.pt'].includes(String(params.model))
        ? String(params.model)
        : 'yolov8n.pt'
      const epochs = clampInt(params.epochs, 80, 1, 300)
      const imgsz = Number(params.imgsz) === 1280 ? 1280 : 640
      const batch = clampInt(params.batch, 8, 1, 64)
      const runName = safeName(params.name, `train_${Date.now()}`)
      const splitAndTrain = [
        'from make_yolo_split import build_split',
        'data_yaml = build_split()',
        'import subprocess, sys',
        `cmd = [sys.executable, "train_yolo.py", "--data", str(data_yaml), "--model", ${JSON.stringify(baseModel)}, "--epochs", ${JSON.stringify(String(epochs))}, "--imgsz", ${JSON.stringify(String(imgsz))}, "--batch", ${JSON.stringify(String(batch))}, "--name", ${JSON.stringify(runName)}, "--no-install"]`,
        ...(params.device === 'cpu' || params.device === '0' ? [`cmd += ["--device", ${JSON.stringify(String(params.device))}]`] : []),
        'raise SystemExit(subprocess.call(cmd))',
      ].join('; ')
      args = ['-c', splitAndTrain]
      label = `Train ${baseModel} (${epochs} ep, ${imgsz}px)`
      break
    }
    case 'prelabel': {
      const batchName = safeName(params.batch, 'batch-1')
      args = ['pipeline.py', 'prelabel', '--batch', batchName]
      if (params.fromJson) args.push('--from-json')
      label = `Pre-Label Batch (${batchName})`
      break
    }
    case 'augment': {
      const batchName = safeName(params.batch, 'batch-1')
      const count = clampInt(params.count, 50, 5, 500)
      args = ['pipeline.py', 'augment', '--batch', batchName, '--count', String(count)]
      label = `Augment Dataset (${batchName}, ${count}+${count})`
      break
    }
    case 'split': {
      args = ['make_yolo_split.py']
      label = 'Rebuild YOLO Train/Val Split'
      break
    }
    case 'export-onnx': {
      const imgsz = Number(params.imgsz) === 1280 ? 1280 : 640
      const exportScript = [
        'import shutil',
        'from pathlib import Path',
        'from ultralytics import YOLO',
        'pt = Path("models/saltfine_yolov8.pt")',
        'if not pt.exists(): raise SystemExit("Live model models/saltfine_yolov8.pt not found")',
        `out = Path(YOLO(str(pt)).export(format="onnx", imgsz=${imgsz}, simplify=False))`,
        'dst = Path("models/saltfine_yolov8.onnx")',
        'shutil.copy2(out, dst)',
        'print(f"[*] Exported ONNX model to {dst} ({dst.stat().st_size / 1e6:.2f} MB)")',
      ].join('; ')
      args = ['-c', exportScript]
      label = `Export Live Model to ONNX (${imgsz}px)`
      break
    }
  }

  const id = `job-${Date.now().toString(36)}`
  const job: DevJob = {
    id,
    type,
    label,
    command: `${path.basename(envDiag.pythonCommand)} ${type === 'train' || type === 'export-onnx' ? `[${type}]` : args.join(' ')}`,
    status: 'running',
    startedAt: new Date().toISOString(),
    logs: [`[start] ${label}`],
  }
  jobs.unshift(job)
  if (jobs.length > MAX_JOBS) jobs.pop()

  const child = spawn(envDiag.pythonCommand, args, {
    cwd: mlDir,
    shell: false,
    env: { ...process.env, PYTHONUNBUFFERED: '1' },
  })
  activeChild = { id, child }

  child.stdout?.on('data', (d) => appendLog(job, String(d)))
  child.stderr?.on('data', (d) => appendLog(job, String(d)))
  child.on('error', (err) => {
    appendLog(job, `[error] ${err.message}`)
    job.status = 'failed'
    job.finishedAt = new Date().toISOString()
    if (activeChild?.id === id) activeChild = null
  })
  child.on('close', (code) => {
    if (job.status === 'running') {
      job.status = code === 0 ? 'succeeded' : 'failed'
    }
    job.exitCode = code
    job.finishedAt = new Date().toISOString()
    appendLog(job, `[done] exit code ${code ?? 'null'}`)
    if (activeChild?.id === id) activeChild = null
  })

  return { ...job, logs: [...job.logs] }
}

export function cancelDevJob(id: string): DevJob | null {
  const job = jobs.find((j) => j.id === id)
  if (!job) return null
  if (activeChild?.id === id) {
    job.status = 'cancelled'
    appendLog(job, '[cancelled] Terminating process...')
    activeChild.child.kill()
  }
  return { ...job, logs: [...job.logs] }
}

export async function runPipelineCommand(args: string[]): Promise<string> {
  const mlDir = resolveMlDir()
  const envDiag = await inspectPythonEnv()
  const pyCmd = envDiag.pythonCommand
  if (!pyCmd) {
    throw new Error('No Python interpreter found.')
  }
  return new Promise((resolve, reject) => {
    execFile(pyCmd, args, { cwd: mlDir, timeout: 30_000 }, (err, stdout, stderr) => {
      const output = [stdout, stderr].filter(Boolean).join('\n').trim()
      if (err) return reject(new Error(output || err.message))
      resolve(output || 'Completed.')
    })
  })
}

export function getReviewStatus() {
  return reviewProcess
    ? { running: true, batch: reviewProcess.batch, url: 'http://127.0.0.1:8765', startedAt: reviewProcess.startedAt }
    : { running: false, batch: null, url: 'http://127.0.0.1:8765', startedAt: null }
}

export async function startReviewServer(batchName: string) {
  if (reviewProcess) return getReviewStatus()
  const safeBatch = safeName(batchName, 'batch-1')
  const mlDir = resolveMlDir()
  const envDiag = await inspectPythonEnv()
  if (!envDiag.pythonCommand) {
    throw new Error('No Python interpreter found.')
  }
  const child = spawn(envDiag.pythonCommand, ['review_server.py', '--batch', safeBatch, '--no-open'], {
    cwd: mlDir,
    shell: false,
  })
  reviewProcess = { batch: safeBatch, child, startedAt: new Date().toISOString() }
  child.on('exit', () => {
    reviewProcess = null
  })
  return getReviewStatus()
}

export function stopReviewServer() {
  if (reviewProcess) {
    reviewProcess.child.kill()
    reviewProcess = null
  }
  return getReviewStatus()
}
