import { expect, test } from '../fixtures'
import { PASSWORD, START_BALANCE } from '../support/data'

// These tests check what is stored in PostgreSQL, not just what the API says.

test('a transfer updates both balances, stores the transaction and writes a matching audit row', { tag: ['@TRF-01', '@TRF-08', '@AUD-01'] }, async ({ api, db, newUser }) => {
  const [from, to] = [await newUser(), await newUser()]
  const { id } = await (await api.transfer(from.token, { toEmail: to.email, amountCents: 1234, note: 'rent' })).json()

  expect(await db.balance(from.id)).toBe(START_BALANCE - 1234)
  expect(await db.balance(to.id)).toBe(START_BALANCE + 1234)
  expect(await db.row('SELECT from_user_id, to_user_id, amount_cents, note FROM transactions WHERE id = $1', [id])).toEqual({
    from_user_id: from.id,
    to_user_id: to.id,
    amount_cents: 1234,
    note: 'rent',
  })
  const audit = await db.row("SELECT actor_id, old_value, new_value FROM audit_log WHERE entity = 'transaction' AND entity_id = $1", [id])
  expect(audit).toEqual({
    actor_id: from.id,
    old_value: { senderBalanceCents: START_BALANCE, recipientBalanceCents: START_BALANCE },
    new_value: { senderBalanceCents: START_BALANCE - 1234, recipientBalanceCents: START_BALANCE + 1234, amountCents: 1234 },
  })
})

test('a refused transfer leaves no trace: balances, transactions and audit log are unchanged', { tag: '@TRF-08' }, async ({ api, db, newUser }) => {
  const [from, to] = [await newUser(), await newUser()]
  const auditBefore = await db.row<{ n: number }>('SELECT count(*)::int AS n FROM audit_log WHERE actor_id = $1', [from.id])

  expect((await api.transfer(from.token, { toEmail: to.email, amountCents: START_BALANCE + 1 })).status()).toBe(422)

  expect(await db.balance(from.id)).toBe(START_BALANCE)
  expect(await db.balance(to.id)).toBe(START_BALANCE)
  expect(await db.transactionCount(from.id)).toBe(0)
  expect(await db.row('SELECT count(*)::int AS n FROM audit_log WHERE actor_id = $1', [from.id])).toEqual(auditBefore)
})

test('a transfer to a frozen account leaves both balances unchanged', { tag: ['@bug:partial-transfer', '@TRF-05', '@TRF-08'] }, async ({ api, db, newUser, adminToken }) => {
  const [from, to] = [await newUser(), await newUser()]
  await api.freeze(adminToken, to.id, true)
  expect((await api.transfer(from.token, { toEmail: to.email, amountCents: 2500 })).status()).toBe(422)
  expect(await db.balance(from.id)).toBe(START_BALANCE)
  expect(await db.balance(to.id)).toBe(START_BALANCE)
})

test('money is neither created nor lost across many transfers', { tag: '@TRF-08' }, async ({ api, db, newUser }) => {
  const users = [await newUser(), await newUser(), await newUser()]
  const transfers = [
    [0, 1, 1500],
    [1, 2, 4200],
    [2, 0, 999],
    [0, 2, 50],
    [1, 0, 7],
  ]
  await Promise.all(transfers.map(([f, t, cents]) => api.transfer(users[f].token, { toEmail: users[t].email, amountCents: cents })))
  const total = await db.row<{ sum: number }>('SELECT sum(balance_cents)::int AS sum FROM users WHERE id = ANY($1)', [users.map((u) => u.id)])
  expect(total!.sum).toBe(3 * START_BALANCE)
})

test.describe('Database constraints are the last line of defence', { tag: '@TRF-08' }, () => {
  test('a balance can never go below zero', async ({ db, newUser }) => {
    const user = await newUser()
    await expect(db.rows('UPDATE users SET balance_cents = -1 WHERE id = $1', [user.id])).rejects.toMatchObject({ code: '23514' })
  })

  test('a transaction cannot be from and to the same user', async ({ db, newUser }) => {
    const user = await newUser()
    await expect(
      db.rows('INSERT INTO transactions (from_user_id, to_user_id, amount_cents) VALUES ($1, $1, 1)', [user.id]),
    ).rejects.toMatchObject({ code: '23514' })
  })

  test('a transaction amount must be positive', async ({ db, newUser }) => {
    const [a, b] = [await newUser(), await newUser()]
    await expect(
      db.rows('INSERT INTO transactions (from_user_id, to_user_id, amount_cents) VALUES ($1, $2, 0)', [a.id, b.id]),
    ).rejects.toMatchObject({ code: '23514' })
  })
})

test('passwords are stored as bcrypt hashes, never as plain text', { tag: '@SEC-03' }, async ({ db, newUser }) => {
  const user = await newUser()
  const { password_hash } = (await db.row('SELECT password_hash FROM users WHERE id = $1', [user.id]))!
  expect(password_hash).toMatch(/^\$2[aby]\$10\$.{53}$/)
  expect(password_hash).not.toContain(PASSWORD)
})

test('logging out marks the session revoked in the database', { tag: '@AUTH-03' }, async ({ api, db, newUser }) => {
  const user = await newUser()
  await api.logout(user.token)
  const sessions = await db.rows('SELECT revoked_at FROM sessions WHERE user_id = $1', [user.id])
  expect(sessions).toHaveLength(1)
  expect(sessions[0].revoked_at).toBeInstanceOf(Date)
})

test('freezing an account is stored with the admin as the actor', { tag: '@AUD-01' }, async ({ api, db, newUser, adminToken }) => {
  const user = await newUser()
  await api.freeze(adminToken, user.id, true)
  expect((await db.row('SELECT frozen FROM users WHERE id = $1', [user.id]))!.frozen).toBe(true)
  const audit = await db.row(
    `SELECT u.email, a.old_value, a.new_value FROM audit_log a JOIN users u ON u.id = a.actor_id
      WHERE a.entity = 'user' AND a.entity_id = $1 AND a.action = 'account.freeze'`,
    [user.id],
  )
  expect(audit).toEqual({ email: 'admin@qa-lab.test', old_value: { frozen: false }, new_value: { frozen: true } })
})
