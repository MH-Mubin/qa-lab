import jwt, { JwtPayload } from 'jsonwebtoken'
import { bug } from '../bugs'
import { config } from '../config'
import { pool } from '../db'

type TokenType = 'access' | '2fa'
const LIFETIME: Record<TokenType, string> = { access: '15m', '2fa': '5m' }

function sign(userId: number, type: TokenType, sessionId?: string) {
  return jwt.sign({ typ: type, sid: sessionId }, config.jwtSecret, {
    subject: String(userId),
    expiresIn: LIFETIME[type] as jwt.SignOptions['expiresIn'],
    algorithm: 'HS256',
  })
}

/** Creates a server-side session and returns an access token bound to it. */
export async function issueSession(userId: number): Promise<string> {
  const { rows } = await pool.query('INSERT INTO sessions (user_id) VALUES ($1) RETURNING id', [userId])
  return sign(userId, 'access', rows[0].id)
}

/** A short-lived token proving the password step passed; exchanged for a session after the 2FA code. */
export const issueChallenge = (userId: number) => sign(userId, '2fa')

export function readToken(token: string, type: TokenType): { userId: number; sessionId?: string } | null {
  try {
    const claims = jwt.verify(token, config.jwtSecret, { algorithms: ['HS256'], ignoreExpiration: bug('expired-jwt') }) as JwtPayload
    if (claims.typ !== type || !claims.sub) return null
    return { userId: Number(claims.sub), sessionId: claims.sid }
  } catch {
    return null
  }
}

export async function revokeSession(sessionId: string) {
  await pool.query('UPDATE sessions SET revoked_at = now() WHERE id = $1 AND revoked_at IS NULL', [sessionId])
}
