import { RequestHandler } from 'express'
import { bug } from '../bugs'
import { pool } from '../db'
import { AppError } from '../errors'
import { readToken } from './tokens'

export interface AuthUser {
  id: number
  email: string
  role: 'user' | 'admin'
  sessionId: string
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthUser
    }
  }
}

/** The user behind a valid, unexpired access token whose session has not been revoked; null otherwise. */
export async function authenticate(token: string | null | undefined): Promise<AuthUser | null> {
  const claims = token ? readToken(token, 'access') : null
  if (!claims?.sessionId) return null
  const { rows } = await pool.query(
    `SELECT u.id, u.email, u.role FROM sessions s JOIN users u ON u.id = s.user_id
      WHERE s.id = $1 AND s.user_id = $2 AND s.revoked_at IS NULL`,
    [claims.sessionId, claims.userId],
  )
  return rows[0] ? { ...rows[0], sessionId: claims.sessionId } : null
}

export const requireAuth: RequestHandler = async (req, _res, next) => {
  const header = req.get('authorization') ?? ''
  const user = header.startsWith('Bearer ') ? await authenticate(header.slice(7)) : null
  if (!user) throw new AppError(401, 'UNAUTHORIZED', 'Log in to continue.')
  req.user = user
  next()
}

export const requireAdmin: RequestHandler = (req, _res, next) => {
  if (req.user?.role !== 'admin' && !bug('admin-no-role')) throw new AppError(403, 'FORBIDDEN', 'Only admins can do this.')
  next()
}

/** The logged-in user; only call after requireAuth. */
export const currentUser = (req: Express.Request): AuthUser => req.user as AuthUser
