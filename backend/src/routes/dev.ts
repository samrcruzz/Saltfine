import crypto from 'crypto'
import fs from 'fs'
import path from 'path'
import { Router, Request, Response } from 'express'
import { addUser, isRole, loadUsers, removeUser, setPassword, setRole } from '../auth/users'
import { dbService, SEED_DEMO_DATA } from '../db'
import { getDevConfig, saveDevConfig } from '../devConfig'
import {
  cancelDevJob,
  getReviewStatus,
  inspectPythonEnv,
  listDevJobs,
  resolveMlDir,
  resolveRepoDir,
  runPipelineCommand,
  startDevJob,
  startReviewServer,
  stopReviewServer,
  type DevJobType,
} from '../devJobs'
import { uploadDir } from './analyze'
import { cameraInbox } from './cycle'

const router = Router()

function fileSha16(filePath: string): string | null {
  if (!fs.existsSync(filePath)) return null
  return crypto.createHash('sha256').update(fs.readFileSync(filePath)).digest('hex').slice(0, 16)
}

function modelFileInfo(filePath: string) {
  if (!fs.existsSync(filePath)) {
    return { exists: false, sizeMb: null, modifiedAt: null, sha: null }
  }
  const st = fs.statSync(filePath)
  return {
    exists: true,
    sizeMb: Number((st.size / (1024 * 1024)).toFixed(2)),
    modifiedAt: st.mtime.toISOString(),
    sha: fileSha16(filePath),
  }
}

function countJpgs(dirPath: string): number {
  if (!fs.existsSync(dirPath)) return 0
  return fs.readdirSync(dirPath).filter((f) => /\.(jpe?g|png|webp|bmp)$/i.test(f)).length
}

function uploadsStats() {
  if (!fs.existsSync(uploadDir)) return { count: 0, sizeMb: 0 }
  const files = fs.readdirSync(uploadDir).filter((f) => f !== '.gitkeep')
  let bytes = 0
  for (const f of files) {
    try {
      bytes += fs.statSync(path.join(uploadDir, f)).size
    } catch {
      /* ignore */
    }
  }
  return { count: files.length, sizeMb: Number((bytes / (1024 * 1024)).toFixed(2)) }
}

// GET /api/dev/status
router.get('/status', async (_req: Request, res: Response) => {
  try {
    const mlDir = resolveMlDir()
    const [python, inboxWaiting] = await Promise.all([
      inspectPythonEnv(),
      Promise.resolve(countJpgs(cameraInbox)),
    ])
    res.json({
      python,
      database: dbService.isPostgres() ? 'postgresql' : 'memory',
      demoData: SEED_DEMO_DATA,
      uploads: uploadsStats(),
      cameraInbox: { folder: cameraInbox, waiting: inboxWaiting },
      liveModel: modelFileInfo(path.join(mlDir, 'models', 'saltfine_yolov8.pt')),
      onnxModel: modelFileInfo(path.join(mlDir, 'models', 'saltfine_yolov8.onnx')),
      config: getDevConfig(),
      reviewServer: getReviewStatus(),
    })
  } catch (err) {
    res.status(500).json({ error: (err as Error).message })
  }
})

// GET /api/dev/config & PUT /api/dev/config
router.get('/config', (_req: Request, res: Response) => {
  res.json(getDevConfig())
})

router.put('/config', (req: Request, res: Response) => {
  try {
    res.json(saveDevConfig(req.body ?? {}))
  } catch (err) {
    res.status(400).json({ error: (err as Error).message })
  }
})

// GET /api/dev/dataset
router.get('/dataset', (_req: Request, res: Response) => {
  try {
    const repoDir = resolveRepoDir()
    const mlDir = resolveMlDir()
    const regPath = path.join(repoDir, 'dataset', 'batches.json')
    if (!fs.existsSync(regPath)) {
      res.json({ holdout: [], batches: [], split: null })
      return
    }
    const reg = JSON.parse(fs.readFileSync(regPath, 'utf8'))
    const batches = Object.entries(reg.batches || {}).map(([name, info]) => {
      const b = info as Record<string, string>
      const origDir = b.originals ? path.join(repoDir, b.originals) : ''
      const imgDir = b.images ? path.join(repoDir, b.images) : ''
      const augDir = b.augmented ? path.join(repoDir, b.augmented) : ''
      const impJson = b.impurities ? path.join(repoDir, b.impurities) : ''
      let handBoxes = 0
      if (impJson && fs.existsSync(impJson)) {
        const meta = JSON.parse(fs.readFileSync(impJson, 'utf8'))
        for (const [k, v] of Object.entries(meta)) {
          if (!k.startsWith('_') && Array.isArray(v)) handBoxes += v.length
        }
      }
      return {
        name,
        originalsCount: origDir && fs.existsSync(origDir) ? fs.readdirSync(origDir).length : 0,
        imagesCount: imgDir ? countJpgs(imgDir) : 0,
        handImpurityBoxes: handBoxes,
        augmentedWithImpurities: augDir ? countJpgs(path.join(augDir, 'with_impurities', 'images')) : 0,
        augmentedWithoutImpurities: augDir ? countJpgs(path.join(augDir, 'without_impurities', 'images')) : 0,
      }
    })

    const splitDir = path.join(mlDir, 'datasets', 'saltfine-real')
    const split = fs.existsSync(splitDir)
      ? {
          trainImages: countJpgs(path.join(splitDir, 'images', 'train')),
          valImages: countJpgs(path.join(splitDir, 'images', 'val')),
        }
      : null

    res.json({ holdout: reg.holdout || [], batches, split })
  } catch (err) {
    res.status(500).json({ error: (err as Error).message })
  }
})

// GET /api/dev/models
router.get('/models', (_req: Request, res: Response) => {
  try {
    const mlDir = resolveMlDir()
    const livePath = path.join(mlDir, 'models', 'saltfine_yolov8.pt')
    const historyPath = path.join(mlDir, 'models', 'versions', 'history.json')
    const versions = fs.existsSync(historyPath) ? JSON.parse(fs.readFileSync(historyPath, 'utf8')) : []

    const runsDir = path.join(mlDir, 'runs')
    const runs = fs.existsSync(runsDir)
      ? fs
          .readdirSync(runsDir, { withFileTypes: true })
          .filter((d) => d.isDirectory() && d.name !== 'eval')
          .map((d) => {
            const runPath = path.join(runsDir, d.name)
            const cmpPath = path.join(runPath, 'compare.json')
            const bestPath = path.join(runPath, 'weights', 'best.pt')
            return {
              name: d.name,
              hasBestWeights: fs.existsSync(bestPath),
              modifiedAt: fs.statSync(runPath).mtime.toISOString(),
              compare: fs.existsSync(cmpPath) ? JSON.parse(fs.readFileSync(cmpPath, 'utf8')) : null,
            }
          })
          .sort((a, b) => b.modifiedAt.localeCompare(a.modifiedAt))
      : []

    res.json({
      liveModel: modelFileInfo(livePath),
      onnxModel: modelFileInfo(path.join(mlDir, 'models', 'saltfine_yolov8.onnx')),
      versions,
      runs,
    })
  } catch (err) {
    res.status(500).json({ error: (err as Error).message })
  }
})

// Jobs
router.get('/jobs', (_req: Request, res: Response) => {
  res.json(listDevJobs())
})

const ALLOWED_JOBS = new Set<DevJobType>(['finetune', 'train', 'prelabel', 'augment', 'split', 'export-onnx'])

router.post('/jobs/start', async (req: Request, res: Response) => {
  try {
    const type = req.body?.type as DevJobType
    if (!ALLOWED_JOBS.has(type)) {
      res.status(400).json({ error: `Unsupported job type: ${String(type)}` })
      return
    }
    const job = await startDevJob(type, req.body?.params ?? {})
    res.status(202).json(job)
  } catch (err) {
    res.status(409).json({ error: (err as Error).message })
  }
})

router.post('/jobs/:id/cancel', (req: Request, res: Response) => {
  const job = cancelDevJob(String(req.params.id))
  if (!job) {
    res.status(404).json({ error: 'Job not found' })
    return
  }
  res.json(job)
})

// Promote / Rollback
router.post('/models/promote', async (req: Request, res: Response) => {
  try {
    const runName = typeof req.body?.run === 'string' ? req.body.run.trim() : ''
    if (!/^[a-zA-Z0-9._-]+$/.test(runName)) {
      res.status(400).json({ error: 'Invalid run name' })
      return
    }
    const args = ['pipeline.py', 'promote', '--run', `runs/${runName}`]
    if (req.body?.force) args.push('--force')
    const output = await runPipelineCommand(args)
    res.json({ ok: true, output })
  } catch (err) {
    res.status(400).json({ error: (err as Error).message })
  }
})

router.post('/models/rollback', async (req: Request, res: Response) => {
  try {
    const version = typeof req.body?.version === 'string' ? req.body.version.trim() : ''
    if (!/^v\d+$/.test(version)) {
      res.status(400).json({ error: 'Invalid version format (expected v1, v2, ...)' })
      return
    }
    const output = await runPipelineCommand(['pipeline.py', 'rollback', '--version', version])
    res.json({ ok: true, output })
  } catch (err) {
    res.status(400).json({ error: (err as Error).message })
  }
})

// Review Server
router.get('/review', (_req: Request, res: Response) => {
  res.json(getReviewStatus())
})

router.post('/review/start', async (req: Request, res: Response) => {
  try {
    const batch = typeof req.body?.batch === 'string' ? req.body.batch : 'batch-1'
    res.json(await startReviewServer(batch))
  } catch (err) {
    res.status(500).json({ error: (err as Error).message })
  }
})

router.post('/review/stop', (_req: Request, res: Response) => {
  res.json(stopReviewServer())
})

// Clear uploads
router.post('/uploads/clear', (_req: Request, res: Response) => {
  if (!fs.existsSync(uploadDir)) {
    res.json({ removed: 0 })
    return
  }
  let removed = 0
  for (const f of fs.readdirSync(uploadDir)) {
    if (f === '.gitkeep') continue
    try {
      fs.unlinkSync(path.join(uploadDir, f))
      removed++
    } catch {
      /* ignore */
    }
  }
  res.json({ removed })
})

// User management
router.get('/users', (_req: Request, res: Response) => {
  res.json(
    loadUsers().map((u) => ({
      username: u.username,
      role: u.role,
      createdAt: u.createdAt,
    }))
  )
})

router.post('/users', async (req: Request, res: Response) => {
  try {
    const username = typeof req.body?.username === 'string' ? req.body.username : ''
    const password = typeof req.body?.password === 'string' ? req.body.password : ''
    const role = typeof req.body?.role === 'string' ? req.body.role : 'viewer'
    if (!isRole(role)) {
      res.status(400).json({ error: 'Role must be viewer or dev' })
      return
    }
    const created = await addUser(username, role, password)
    res.status(201).json({ username: created.username, role: created.role, createdAt: created.createdAt })
  } catch (err) {
    res.status(400).json({ error: (err as Error).message })
  }
})

router.patch('/users/:username', async (req: Request, res: Response) => {
  try {
    const target = String(req.params.username)
    if (req.body?.role !== undefined) {
      if (!isRole(req.body.role)) {
        res.status(400).json({ error: 'Role must be viewer or dev' })
        return
      }
      if (req.user?.username.toLowerCase() === target.toLowerCase() && req.body.role !== 'dev') {
        res.status(400).json({ error: 'Cannot demote your own active dev session' })
        return
      }
      setRole(target, req.body.role)
    }
    if (typeof req.body?.password === 'string' && req.body.password.length > 0) {
      await setPassword(target, req.body.password)
    }
    res.json({ ok: true })
  } catch (err) {
    res.status(400).json({ error: (err as Error).message })
  }
})

router.delete('/users/:username', (req: Request, res: Response) => {
  const target = String(req.params.username)
  if (req.user?.username.toLowerCase() === target.toLowerCase()) {
    res.status(400).json({ error: 'Cannot remove the currently signed-in account' })
    return
  }
  const ok = removeUser(target)
  if (!ok) {
    res.status(404).json({ error: `No user '${target}'` })
    return
  }
  res.json({ ok: true })
})

export default router
