import bcrypt from 'bcryptjs'
import { Router } from 'express'
import { writeAudit } from '../audit'
import { currentUser, requireAuth } from '../auth/middleware'
import { issueChallenge, issueSession, readToken, revokeSession } from '../auth/tokens'
import { newTotpSecret, verifyTotp } from '../auth/totp'
import { isUniqueViolation, pool, tx } from '../db'
import { closeSession } from '../realtime'
import { AppError, validation } from '../errors'
import { checkEmail, checkPassword } from '../rules/account-rules'

export const authRouter = Router()

const invalidCredentials = () => new AppError(401, 'INVALID_CREDENTIALS', 'Email or password is incorrect.')
const invalidCode = () => new AppError(401, 'INVALID_CODE', 'The code is incorrect or has expired.')
// Compared against when the email is unknown, so both failures take the same time.
const DUMMY_HASH = bcrypt.hashSync('not-a-real-password', 10)

authRouter.post('/signup', async (req, res) => {
  const { email, password } = req.body ?? {}
  const problem = checkEmail(email) ?? checkPassword(password)
  if (problem) throw validation(problem)
  const hash = await bcrypt.hash(password, 10)
  try {
    const { rows } = await pool.query('INSERT INTO users (email, password_hash) VALUES ($1, $2) RETURNING id, email', [
      email.toLowerCase(),
      hash,
    ])
    res.status(201).json(rows[0])
  } catch (error) {
    if (isUniqueViolation(error)) throw new AppError(409, 'EMAIL_TAKEN', 'An account with this email already exists.')
    throw error
  }
})

authRouter.post('/login', async (req, res) => {
  const { email, password } = req.body ?? {}
  if (typeof email !== 'string' || typeof password !== 'string') throw invalidCredentials()
  const { rows } = await pool.query('SELECT id, password_hash, totp_enabled FROM users WHERE email = $1', [email.toLowerCase()])
  const user = rows[0]
  const matches = await bcrypt.compare(password, user?.password_hash ?? DUMMY_HASH)
  if (!user || !matches) throw invalidCredentials()
  if (user.totp_enabled) {
    res.json({ twoFactorRequired: true, challenge: issueChallenge(user.id) })
  } else {
    res.json({ token: await issueSession(user.id) })
  }
})

authRouter.post('/login/2fa', async (req, res) => {
  const { challenge, code } = req.body ?? {}
  const claims = typeof challenge === 'string' ? readToken(challenge, '2fa') : null
  if (!claims) throw invalidCode()
  const { rows } = await pool.query('SELECT totp_secret FROM users WHERE id = $1 AND totp_enabled', [claims.userId])
  if (!rows[0] || typeof code !== 'string' || !verifyTotp(rows[0].totp_secret, code)) throw invalidCode()
  res.json({ token: await issueSession(claims.userId) })
})

authRouter.post('/logout', requireAuth, async (req, res) => {
  await revokeSession(currentUser(req).sessionId)
  closeSession(currentUser(req).sessionId)
  res.status(204).end()
})

authRouter.post('/2fa/setup', requireAuth, async (req, res) => {
  const user = currentUser(req)
  const secret = newTotpSecret()
  const { rowCount } = await pool.query('UPDATE users SET totp_secret = $1 WHERE id = $2 AND NOT totp_enabled', [secret, user.id])
  if (!rowCount) throw new AppError(409, 'ALREADY_ENABLED', 'Two-factor login is already on.')
  const label = encodeURIComponent(`Ledger:${user.email}`)
  res.json({ secret, otpauthUrl: `otpauth://totp/${label}?secret=${secret}&issuer=Ledger` })
})

authRouter.post('/2fa/enable', requireAuth, async (req, res) => {
  const user = currentUser(req)
  const { code } = req.body ?? {}
  await tx(async (client) => {
    const { rows } = await client.query('SELECT totp_secret, totp_enabled FROM users WHERE id = $1 FOR UPDATE', [user.id])
    if (rows[0].totp_enabled) throw new AppError(409, 'ALREADY_ENABLED', 'Two-factor login is already on.')
    if (!rows[0].totp_secret) throw new AppError(409, 'NOT_SET_UP', 'Start two-factor setup first.')
    if (typeof code !== 'string' || !verifyTotp(rows[0].totp_secret, code)) throw invalidCode()
    await client.query('UPDATE users SET totp_enabled = true WHERE id = $1', [user.id])
    await writeAudit(client, { actorId: user.id, action: '2fa.enable', entity: 'user', entityId: user.id, oldValue: { totpEnabled: false }, newValue: { totpEnabled: true } })
  })
  res.status(204).end()
})
