import { expect, test } from '../fixtures'
import { SEED } from '../support/data'

test.describe('Role-based access', { tag: '@ADM-01' }, () => {
  test('a regular user gets 403 on every admin endpoint', { tag: '@bug:admin-no-role' }, async ({ api, newUser }) => {
    const user = await newUser()
    for (const res of [await api.adminUsers(user.token), await api.audit(user.token), await api.freeze(user.token, user.id, true)]) {
      expect(res.status(), res.url()).toBe(403)
      expect((await res.json()).error.code).toBe('FORBIDDEN')
    }
    expect((await (await api.me(user.token)).json()).frozen).toBe(false)
  })

  test('without a login, admin endpoints return 401', async ({ api }) => {
    expect((await api.adminUsers('')).status()).toBe(401)
  })
})

test.describe('User search', () => {
  test('finds users by part of their email', { tag: '@ADM-02' }, async ({ api, newUser, adminToken }) => {
    const user = await newUser('findme')
    const found = await (await api.adminUsers(adminToken, user.email.slice(0, 18))).json()
    expect(found.map((u: { email: string }) => u.email)).toContain(user.email)
  })

  test('treats % and _ as plain text, not SQL wildcards', { tag: ['@ADM-02', '@SEC-01'] }, async ({ api, adminToken }) => {
    expect(await (await api.adminUsers(adminToken, '%')).json()).toEqual([])
    expect(await (await api.adminUsers(adminToken, '_')).json()).toEqual([])
  })

  test("never returns password hashes or 2FA secrets", { tag: ['@ADM-02', '@SEC-03'] }, async ({ api, adminToken }) => {
    const [first] = await (await api.adminUsers(adminToken, SEED.bob)).json()
    expect(Object.keys(first).sort()).toEqual(['balanceCents', 'email', 'frozen', 'id', 'role'])
  })
})

test.describe('Freezing accounts', () => {
  test('freezing blocks transfers and unfreezing restores them', { tag: ['@ADM-02', '@TRF-05'] }, async ({ api, newUser, adminToken }) => {
    const [user, other] = [await newUser(), await newUser()]
    const frozen = await api.freeze(adminToken, user.id, true)
    expect(frozen.status()).toBe(200)
    expect(await frozen.json()).toMatchObject({ id: user.id, frozen: true })
    expect((await api.transfer(user.token, { toEmail: other.email, amountCents: 1 })).status()).toBe(422)

    await api.freeze(adminToken, user.id, false)
    expect((await api.transfer(user.token, { toEmail: other.email, amountCents: 1 })).status()).toBe(201)
  })

  test('each freeze and unfreeze is recorded in the audit log', { tag: '@AUD-01' }, async ({ api, newUser, adminToken }) => {
    const user = await newUser()
    await api.freeze(adminToken, user.id, true)
    await api.freeze(adminToken, user.id, false)
    const audit: Array<{ action: string; entityId: number; actorEmail: string; oldValue: unknown; newValue: unknown }> =
      await (await api.audit(adminToken)).json()
    const mine = audit.filter((row) => row.entityId === user.id && row.action.startsWith('account.'))
    expect(mine.map((row) => [row.action, row.oldValue, row.newValue])).toEqual([
      ['account.unfreeze', { frozen: true }, { frozen: false }],
      ['account.freeze', { frozen: false }, { frozen: true }],
    ])
    expect(mine.every((row) => row.actorEmail === SEED.admin)).toBe(true)
  })

  test('admin accounts cannot be frozen', { tag: '@ADM-02' }, async ({ api, adminToken }) => {
    const [admin] = await (await api.adminUsers(adminToken, SEED.admin)).json()
    const res = await api.freeze(adminToken, admin.id, true)
    expect(res.status()).toBe(422)
    expect((await res.json()).error.code).toBe('CANNOT_FREEZE_ADMIN')
  })

  test('validates the request', { tag: '@ADM-02' }, async ({ api, newUser, adminToken }) => {
    const user = await newUser()
    expect((await api.freeze(adminToken, user.id, 'yes' as unknown as boolean)).status()).toBe(422)
    expect((await api.freeze(adminToken, 2_000_000_000, true)).status()).toBe(404)
    expect((await api.freeze(adminToken, 99_999_999_999, true)).status()).toBe(404)
  })
})
