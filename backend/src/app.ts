import express from 'express'
import cors from 'cors'
import path from 'path'
import { authenticate, requireDev } from './auth/middleware'
import authRouter from './routes/auth'
import recordsRouter from './routes/records'
import analyzeRouter from './routes/analyze'
import cycleRouter from './routes/cycle'
import devRouter from './routes/dev'
import { dbService, SEED_DEMO_DATA } from './db'

// Access model:
//   Default (public / viewer): full access to the operational web dashboard (live results, lab analysis, records, reports)
//   Dev role:                  everything above, plus the Dev Console (/api/dev/*) and destructive record cleanup
export function createApp() {
  const app = express()

  // Allow the Vite dev server on port 5173 / 5180 (credentials = the session cookie)
  app.use(
    cors({
      origin: ['http://localhost:5173', 'http://127.0.0.1:5173', 'http://localhost:5180', 'http://127.0.0.1:5180'],
      credentials: true,
    })
  )
  app.use(express.json())
  app.use(express.urlencoded({ extended: true }))
  app.use(authenticate)

  // Public / Default Dashboard
  app.use('/api/auth', authRouter)
  app.get('/api/health', (_req, res) => {
    res.json({
      status: 'online',
      system: 'SALTURE Automated Sea Salt Fineness Sorter',
      version: '1.0.0-ts',
      // 'postgresql' = records are saved; 'memory' = PostgreSQL is not connected, records are lost on restart
      database: dbService.isPostgres() ? 'postgresql' : 'memory',
      // true = SEED_DEMO_DATA is on: simulated demo records are mixed into the in-memory store
      demo_data: SEED_DEMO_DATA,
      timestamp: new Date().toISOString(),
    })
  })

  const uploadDir = path.join(process.cwd(), 'uploads')
  app.use('/api/images', express.static(uploadDir))
  app.use('/api/records', recordsRouter)
  app.use('/api/cycle', cycleRouter)
  app.use('/api/analyze', analyzeRouter)

  // Dev Console only
  app.use('/api/dev', requireDev, devRouter)

  return app
}
