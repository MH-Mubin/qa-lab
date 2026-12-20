import express from 'express'
import path from 'node:path'
import { bugsEnabled } from './bugs'
import { AppError, errorHandler } from './errors'
import { adminRouter } from './routes/admin'
import { authRouter } from './routes/auth'
import { walletRouter } from './routes/wallet'
import { securityHeaders } from './security-headers'

export function createApp() {
  const app = express()
  app.disable('x-powered-by')
  app.use(securityHeaders)
  app.use(express.json({ limit: '10kb' }))

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', bugsEnabled: bugsEnabled() })
  })
  app.use('/api/auth', authRouter)
  app.use('/api/admin', adminRouter)
  app.use('/api', walletRouter)
  app.use('/api', () => {
    throw new AppError(404, 'NOT_FOUND', 'No such endpoint.')
  })

  // The React pages; any other path gets index.html so client-side routes work on reload.
  const publicDir = path.join(__dirname, 'public')
  app.use(express.static(publicDir))
  app.get('/{*path}', (_req, res) => {
    res.sendFile(path.join(publicDir, 'index.html'))
  })

  app.use(errorHandler)
  return app
}
