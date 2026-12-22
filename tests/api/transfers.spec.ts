import { randomUUID } from 'node:crypto'
import { expect, test, TestUser } from '../fixtures'
import { ApiClient } from '../support/api-client'
import { DAILY_LIMIT, START_BALANCE, uniqueEmail } from '../support/data'

/** Gives a new user 1,500.00 by having two donors each send their whole starting balance. */
async function richUser(api: ApiClient, newUser: (prefix?: string) => Promise<TestUser>) {
  const rich = await newUser('rich')
  for (const donor of [await newUser('donor'), await newUser('donor')]) {
    expect((await api.transfer(donor.token, { toEmail: rich.email, amountCents: START_BALANCE })).status()).toBe(201)
  }
  return rich
}

async function expectRefused(res: Awaited<ReturnType<ApiClient['transfer']>>, status: number, code: string) {
  expect(res.status()).toBe(status)
  expect((await res.json()).error.code).toBe(code)
}

test.describe('Transfer amount: boundary values around the balance (500.00)', { tag: '@TRF-02' }, () => {
  const invalid: Array<[string, unknown]> = [
    ['zero', 0],
    ['negative', -1],
    ['fractional cents', 1.5],
    ['a numeric string', '100'],
    ['missing', undefined],
  ]
  for (const [name, amountCents] of invalid) {
    test(`refuses an amount that is ${name}, and moves no money`, async ({ api, newUser }) => {
      const [from, to] = [await newUser(), await newUser()]
      await expectRefused(await api.transfer(from.token, { toEmail: to.email, amountCents }), 422, 'VALIDATION')
      expect(await api.balance(from.token)).toBe(START_BALANCE)
    })
  }

  test('accepts 1 cent, the smallest amount', async ({ api, newUser }) => {
    const [from, to] = [await newUser(), await newUser()]
    const res = await api.transfer(from.token, { toEmail: to.email, amountCents: 1, note: 'min' })
    expect(res.status()).toBe(201)
    expect(await res.json()).toMatchObject({ fromEmail: from.email, toEmail: to.email, amountCents: 1, note: 'min' })
    expect(await api.balance(from.token)).toBe(START_BALANCE - 1)
    expect(await api.balance(to.token)).toBe(START_BALANCE + 1)
  })

  test('accepts exactly the whole balance, leaving 0.00', async ({ api, newUser }) => {
    const [from, to] = [await newUser(), await newUser()]
    expect((await api.transfer(from.token, { toEmail: to.email, amountCents: START_BALANCE })).status()).toBe(201)
    expect(await api.balance(from.token)).toBe(0)
  })

  test('refuses 1 cent more than the balance', async ({ api, newUser }) => {
    const [from, to] = [await newUser(), await newUser()]
    await expectRefused(await api.transfer(from.token, { toEmail: to.email, amountCents: START_BALANCE + 1 }), 422, 'INSUFFICIENT_FUNDS')
  })
})

test.describe('Daily limit: boundary values around 1,000.00', { tag: '@TRF-03' }, () => {
  test('accepts exactly the limit, then refuses 1 more cent the same day', async ({ api, newUser }) => {
    const rich = await richUser(api, newUser)
    const to = await newUser()
    expect((await api.transfer(rich.token, { toEmail: to.email, amountCents: DAILY_LIMIT })).status()).toBe(201)
    await expectRefused(await api.transfer(rich.token, { toEmail: to.email, amountCents: 1 }), 422, 'DAILY_LIMIT')
    expect(await api.balance(rich.token)).toBe(3 * START_BALANCE - DAILY_LIMIT)
  })

  test('refuses a single transfer 1 cent over the limit even when the balance covers it', { tag: '@bug:limit-off-by-one' }, async ({ api, newUser }) => {
    const rich = await richUser(api, newUser)
    const to = await newUser()
    await expectRefused(await api.transfer(rich.token, { toEmail: to.email, amountCents: DAILY_LIMIT + 1 }), 422, 'DAILY_LIMIT')
  })

  test('counts only money sent, not money received', async ({ api, newUser }) => {
    // The rich user received 1,000.00 today and has sent nothing, so the full limit is still available.
    const rich = await richUser(api, newUser)
    const to = await newUser()
    expect((await api.transfer(rich.token, { toEmail: to.email, amountCents: DAILY_LIMIT })).status()).toBe(201)
  })
})

test.describe('Transfer rules: decision table', () => {
  test('refuses sending money to yourself', { tag: '@TRF-04' }, async ({ api, newUser }) => {
    const user = await newUser()
    await expectRefused(await api.transfer(user.token, { toEmail: user.email, amountCents: 100 }), 422, 'SELF_TRANSFER')
  })

  test('refuses an unknown recipient with 404', { tag: '@TRF-04' }, async ({ api, newUser }) => {
    const user = await newUser()
    await expectRefused(await api.transfer(user.token, { toEmail: uniqueEmail('ghost'), amountCents: 100 }), 404, 'RECIPIENT_NOT_FOUND')
  })

  test('finds the recipient whatever the letter case and surrounding spaces', { tag: '@TRF-04' }, async ({ api, newUser }) => {
    const [from, to] = [await newUser(), await newUser()]
    const res = await api.transfer(from.token, { toEmail: `  ${to.email.toUpperCase()} `, amountCents: 100 })
    expect(res.status()).toBe(201)
    expect((await res.json()).toEmail).toBe(to.email)
  })

  test('refuses when the sender is frozen', { tag: '@TRF-05' }, async ({ api, newUser, adminToken }) => {
    const [from, to] = [await newUser(), await newUser()]
    await api.freeze(adminToken, from.id, true)
    await expectRefused(await api.transfer(from.token, { toEmail: to.email, amountCents: 100 }), 422, 'ACCOUNT_FROZEN')
  })

  test('refuses when the recipient is frozen', { tag: ['@bug:partial-transfer', '@TRF-05'] }, async ({ api, newUser, adminToken }) => {
    const [from, to] = [await newUser(), await newUser()]
    await api.freeze(adminToken, to.id, true)
    await expectRefused(await api.transfer(from.token, { toEmail: to.email, amountCents: 100 }), 422, 'ACCOUNT_FROZEN')
    expect(await api.balance(from.token)).toBe(START_BALANCE)
  })

  test('accepts a 140-character note and refuses 141', { tag: '@TRF-06' }, async ({ api, newUser }) => {
    const [from, to] = [await newUser(), await newUser()]
    expect((await api.transfer(from.token, { toEmail: to.email, amountCents: 1, note: 'n'.repeat(140) })).status()).toBe(201)
    await expectRefused(await api.transfer(from.token, { toEmail: to.email, amountCents: 1, note: 'n'.repeat(141) }), 422, 'VALIDATION')
  })

  test('requires a login', { tag: '@AUTH-02' }, async ({ api }) => {
    await expectRefused(await api.transfer('', { toEmail: 'x@example.test', amountCents: 1 }), 401, 'UNAUTHORIZED')
  })
})

test.describe('Idempotency and concurrency', { tag: '@TRF-07' }, () => {
  test('repeating a request with the same Idempotency-Key returns the original and moves money once', async ({ api, newUser }) => {
    const [from, to] = [await newUser(), await newUser()]
    const key = randomUUID()
    const first = await api.transfer(from.token, { toEmail: to.email, amountCents: 700 }, key)
    const again = await api.transfer(from.token, { toEmail: to.email, amountCents: 700 }, key)
    expect(first.status()).toBe(201)
    expect(again.status()).toBe(200)
    expect((await again.json()).id).toBe((await first.json()).id)
    expect(await api.balance(from.token)).toBe(START_BALANCE - 700)
  })

  test('five simultaneous requests with the same key move money once', async ({ api, newUser }) => {
    const [from, to] = [await newUser(), await newUser()]
    const key = randomUUID()
    const responses = await Promise.all(Array.from({ length: 5 }, () => api.transfer(from.token, { toEmail: to.email, amountCents: 300 }, key)))
    const statuses = responses.map((res) => res.status()).sort()
    expect(statuses).toEqual([200, 200, 200, 200, 201])
    const ids = new Set(await Promise.all(responses.map(async (res) => (await res.json()).id)))
    expect(ids.size).toBe(1)
    expect(await api.balance(from.token)).toBe(START_BALANCE - 300)
  })

  test('ten simultaneous transfers can never overdraw the account', async ({ api, newUser }) => {
    const [from, to] = [await newUser(), await newUser()]
    // 10 × 100.00 against a 500.00 balance: exactly 5 can succeed.
    const responses = await Promise.all(Array.from({ length: 10 }, () => api.transfer(from.token, { toEmail: to.email, amountCents: 10_000 })))
    const statuses = responses.map((res) => res.status())
    expect(statuses.filter((s) => s === 201)).toHaveLength(5)
    expect(statuses.filter((s) => s === 422)).toHaveLength(5)
    expect(await api.balance(from.token)).toBe(0)
    expect(await api.balance(to.token)).toBe(START_BALANCE * 2)
  })
})
