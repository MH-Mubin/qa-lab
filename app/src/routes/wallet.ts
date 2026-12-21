import { Router } from 'express'
import { Pool, PoolClient } from 'pg'
import { writeAudit } from '../audit'
import { currentUser, requireAuth } from '../auth/middleware'
import { bug } from '../bugs'
import { isUniqueViolation, pool, tx } from '../db'
import { AppError, validation } from '../errors'
import { parseId } from '../ids'
import { notify } from '../realtime'
import { checkTransfer, DAILY_LIMIT_CENTS, TRANSFER_MESSAGES } from '../rules/transfer-rules'

export const walletRouter = Router()
const PAGE_SIZE = 10

const TRANSACTION_SELECT = `
  SELECT t.id, f.email AS "fromEmail", r.email AS "toEmail", t.amount_cents AS "amountCents",
         t.note, t.created_at AS "createdAt"
    FROM transactions t
    JOIN users f ON f.id = t.from_user_id
    JOIN users r ON r.id = t.to_user_id`

async function findTransaction(db: Pool | PoolClient, where: string, params: unknown[]) {
  const { rows } = await db.query(`${TRANSACTION_SELECT} WHERE ${where}`, params)
  return rows[0]
}

walletRouter.get('/me', requireAuth, async (req, res) => {
  const { rows } = await pool.query(
    `SELECT id, email, role, balance_cents AS "balanceCents", frozen, totp_enabled AS "twoFactorEnabled"
       FROM users WHERE id = $1`,
    [currentUser(req).id],
  )
  if (bug('schema-drift')) {
    const { balanceCents, ...rest } = rows[0]
    res.json({ ...rest, balance: balanceCents })
    return
  }
  res.json(rows[0])
})

walletRouter.post('/transfers', requireAuth, async (req, res) => {
  const me = currentUser(req).id
  const { toEmail, amountCents, note = '' } = req.body ?? {}
  if (typeof toEmail !== 'string') throw validation('Enter the recipient email.')
  if (typeof note !== 'string' || note.length > 140) throw validation('Note must be 140 characters or fewer.')
  const key = req.get('idempotency-key') ?? null
  if (key !== null && (key.length === 0 || key.length > 100)) throw validation('Idempotency-Key must be 1–100 characters.')

  const replay = key && (await findTransaction(pool, 't.from_user_id = $1 AND t.idempotency_key = $2', [me, key]))
  if (replay) {
    res.status(200).json(replay)
    return
  }

  if (bug('partial-transfer')) await debitOutsideTransaction(me, amountCents, toEmail)

  let created: { id: number; recipientId: number; recipientBalanceCents: number }
  try {
    created = await tx(async (client) => {
      const { rows: found } = await client.query('SELECT id FROM users WHERE email = $1', [toEmail.trim().toLowerCase()])
      const recipientId: number | undefined = found[0]?.id
      // Lock both rows in id order so concurrent transfers between the same two users can't deadlock.
      const { rows: locked } = await client.query(
        'SELECT id, balance_cents, frozen FROM users WHERE id = ANY($1) ORDER BY id FOR UPDATE',
        [[me, recipientId].filter(Boolean)],
      )
      const sender = locked.find((row) => row.id === me)
      const recipient = recipientId === undefined ? null : locked.find((row) => row.id === recipientId)
      const { rows: sent } = await client.query(
        `SELECT COALESCE(SUM(amount_cents), 0)::int AS total FROM transactions
          WHERE from_user_id = $1 AND created_at >= date_trunc('day', now(), 'UTC')`,
        [me],
      )
      const problem = checkTransfer({
        amountCents,
        sender: { id: me, balanceCents: sender.balance_cents, frozen: sender.frozen, sentTodayCents: sent[0].total },
        recipient: recipient ? { id: recipient.id, frozen: recipient.frozen } : null,
      }, bug('limit-off-by-one') ? DAILY_LIMIT_CENTS + 1 : DAILY_LIMIT_CENTS)
      if (problem) throw new AppError(problem === 'RECIPIENT_NOT_FOUND' ? 404 : 422, problem, TRANSFER_MESSAGES[problem])

      await client.query('UPDATE users SET balance_cents = balance_cents - $1 WHERE id = $2', [amountCents, me])
      await client.query('UPDATE users SET balance_cents = balance_cents + $1 WHERE id = $2', [amountCents, recipient.id])
      const { rows: inserted } = await client.query(
        'INSERT INTO transactions (from_user_id, to_user_id, amount_cents, note, idempotency_key) VALUES ($1, $2, $3, $4, $5) RETURNING id',
        [me, recipient.id, amountCents, note, key],
      )
      await writeAudit(client, {
        actorId: me,
        action: 'transfer',
        entity: 'transaction',
        entityId: inserted[0].id,
        oldValue: { senderBalanceCents: sender.balance_cents, recipientBalanceCents: recipient.balance_cents },
        newValue: {
          senderBalanceCents: sender.balance_cents - amountCents,
          recipientBalanceCents: recipient.balance_cents + amountCents,
          amountCents,
        },
      })
      return { id: inserted[0].id, recipientId: recipient.id, recipientBalanceCents: recipient.balance_cents + amountCents }
    })
  } catch (error) {
    // Two requests with the same key raced; the loser returns the winner's transaction.
    const winner = key && isUniqueViolation(error) && (await findTransaction(pool, 't.from_user_id = $1 AND t.idempotency_key = $2', [me, key]))
    if (!winner) throw error
    res.status(200).json(winner)
    return
  }
  const transaction = await findTransaction(pool, 't.id = $1', [created.id])
  notify(created.recipientId, { type: 'transfer.received', transaction, balanceCents: created.recipientBalanceCents })
  res.status(201).json(transaction)
})

walletRouter.get('/transactions', requireAuth, async (req, res) => {
  const me = currentUser(req).id
  const page = req.query.page === undefined ? 1 : Number(req.query.page)
  if (!Number.isSafeInteger(page) || page < 1) throw validation('page must be a whole number from 1.')
  const { rows: items } = await pool.query(
    `${TRANSACTION_SELECT} WHERE t.from_user_id = $1 OR t.to_user_id = $1 ORDER BY t.id DESC LIMIT $2 OFFSET $3`,
    [me, PAGE_SIZE, (page - 1) * PAGE_SIZE],
  )
  const { rows: count } = await pool.query(
    'SELECT count(*)::int AS total FROM transactions WHERE from_user_id = $1 OR to_user_id = $1',
    [me],
  )
  res.json({ items, page, pageSize: PAGE_SIZE, total: count[0].total })
})

walletRouter.get('/transactions/:id', requireAuth, async (req, res) => {
  const id = parseId(req.params.id)
  const found = !id
    ? null
    : bug('idor-transaction')
      ? await findTransaction(pool, 't.id = $1', [id])
      : await findTransaction(pool, 't.id = $1 AND (t.from_user_id = $2 OR t.to_user_id = $2)', [id, currentUser(req).id])
  // Same 404 whether the transaction is missing or someone else's, so ids can't be probed.
  if (!found) throw new AppError(404, 'NOT_FOUND', 'Transaction not found.')
  res.json(found)
})

/**
 * Seeded fault `partial-transfer`: the debit is sent on the pool, outside the transaction, before the recipient is
 * checked. When the transfer is then refused because the recipient is frozen, the sender has already lost the money.
 */
async function debitOutsideTransaction(senderId: number, amountCents: unknown, toEmail: string) {
  if (typeof amountCents !== 'number' || !Number.isSafeInteger(amountCents) || amountCents < 1) return
  await pool.query(
    `UPDATE users s SET balance_cents = s.balance_cents - $1
       FROM users r WHERE s.id = $2 AND r.email = $3 AND r.frozen AND s.balance_cents >= $1`,
    [amountCents, senderId, toEmail.trim().toLowerCase()],
  )
}
