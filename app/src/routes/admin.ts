import { Router } from 'express'
import { writeAudit } from '../audit'
import { currentUser, requireAdmin, requireAuth } from '../auth/middleware'
import { pool, tx } from '../db'
import { AppError, validation } from '../errors'
import { parseId } from '../ids'

export const adminRouter = Router()
adminRouter.use(requireAuth, requireAdmin)

const USER_COLUMNS = 'id, email, role, balance_cents AS "balanceCents", frozen'

adminRouter.get('/users', async (req, res) => {
  const q = typeof req.query.q === 'string' ? req.query.q.trim().toLowerCase() : ''
  const { rows } = await pool.query(
    `SELECT ${USER_COLUMNS} FROM users WHERE email LIKE '%' || $1 || '%' ORDER BY id DESC LIMIT 50`,
    [q.replace(/[\\%_]/g, (c) => `\\${c}`)],
  )
  res.json(rows)
})

adminRouter.post('/users/:id/freeze', async (req, res) => {
  const id = parseId(req.params.id)
  const { frozen } = req.body ?? {}
  if (!id) throw new AppError(404, 'NOT_FOUND', 'User not found.')
  if (typeof frozen !== 'boolean') throw validation('frozen must be true or false.')
  const user = await tx(async (client) => {
    const { rows } = await client.query('SELECT role, frozen FROM users WHERE id = $1 FOR UPDATE', [id])
    if (!rows[0]) throw new AppError(404, 'NOT_FOUND', 'User not found.')
    if (rows[0].role === 'admin') throw new AppError(422, 'CANNOT_FREEZE_ADMIN', 'Admin accounts cannot be frozen.')
    const { rows: updated } = await client.query(`UPDATE users SET frozen = $1 WHERE id = $2 RETURNING ${USER_COLUMNS}`, [frozen, id])
    await writeAudit(client, {
      actorId: currentUser(req).id,
      action: frozen ? 'account.freeze' : 'account.unfreeze',
      entity: 'user',
      entityId: id,
      oldValue: { frozen: rows[0].frozen },
      newValue: { frozen },
    })
    return updated[0]
  })
  res.json(user)
})

adminRouter.get('/audit', async (_req, res) => {
  const { rows } = await pool.query(
    `SELECT a.id, u.email AS "actorEmail", a.action, a.entity, a.entity_id AS "entityId",
            a.old_value AS "oldValue", a.new_value AS "newValue", a.created_at AS "createdAt"
       FROM audit_log a JOIN users u ON u.id = a.actor_id
      ORDER BY a.id DESC LIMIT 50`,
  )
  res.json(rows)
})
