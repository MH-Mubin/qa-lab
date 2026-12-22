import { expect, test } from '../fixtures'
import { START_BALANCE } from '../support/data'

const SQL_PAYLOADS = ["' OR '1'='1' --", "'; DROP TABLE users; --", '" OR ""="', "1' UNION SELECT password_hash FROM users --"]

test.describe('SQL injection probes', { tag: '@SEC-01' }, () => {
  for (const payload of SQL_PAYLOADS) {
    test(`login treats ${JSON.stringify(payload)} as a wrong email, not as SQL`, async ({ api }) => {
      const res = await api.login(payload, payload)
      expect(res.status()).toBe(401)
      expect((await res.json()).error.code).toBe('INVALID_CREDENTIALS')
    })
  }

  test('admin search treats SQL as text and finds nothing', async ({ api, adminToken }) => {
    for (const payload of SQL_PAYLOADS) {
      const res = await api.adminUsers(adminToken, payload)
      expect(res.status(), payload).toBe(200)
      expect(await res.json(), payload).toEqual([])
    }
  })

  test('a recipient email containing SQL matches no account and moves no money', async ({ api, newUser }) => {
    const user = await newUser()
    const res = await api.transfer(user.token, { toEmail: "x' OR '1'='1", amountCents: 100 })
    expect(res.status()).toBe(404)
    expect(await api.balance(user.token)).toBe(START_BALANCE)
  })

  test('a note containing SQL is stored exactly as typed, and the tables are intact', { tag: '@TRF-06' }, async ({ api, db, newUser }) => {
    const [from, to] = [await newUser(), await newUser()]
    const note = "'); DROP TABLE users; --"
    const { id } = await (await api.transfer(from.token, { toEmail: to.email, amountCents: 100, note })).json()
    expect((await (await api.transaction(from.token, id)).json()).note).toBe(note)
    expect((await db.row<{ n: number }>('SELECT count(*)::int AS n FROM users'))!.n).toBeGreaterThan(0)
  })
})

test.describe('Malformed and oversized requests', () => {
  test('a body over the 10 kB limit gets 413, not a server error', { tag: '@API-02' }, async ({ request }) => {
    const res = await request.post('/api/auth/signup', {
      data: { email: `${'x'.repeat(11_000)}@example.test`, password: 'Passw0rd!' },
    })
    expect(res.status()).toBe(413)
    expect(await res.json()).toEqual({ error: { code: 'PAYLOAD_TOO_LARGE', message: 'Request body is too large.' } })
  })

  test('malformed JSON gets 400 without leaking a stack trace', { tag: '@API-02' }, async ({ request }) => {
    const res = await request.post('/api/auth/login', { headers: { 'Content-Type': 'application/json' }, data: '{"email": ' })
    expect(res.status()).toBe(400)
    const text = await res.text()
    expect(JSON.parse(text)).toEqual({ error: { code: 'BAD_JSON', message: 'Request body is not valid JSON.' } })
    expect(text).not.toMatch(/at \w+ \(|node_modules/)
  })

  // PostgreSQL text can't hold a null character. OWASP ZAP found that the admin search answered it with a 500.
  test('a null character in any text field is refused, and moves no money', { tag: '@API-02' }, async ({ api, adminToken, newUser }) => {
    const [from, to] = [await newUser(), await newUser()]
    const attempts = {
      search: await api.adminUsers(adminToken, 'a\u0000b'),
      login: await api.login('a\u0000b@example.test'),
      signup: await api.signup('a\u0000b@example.test'),
      recipient: await api.transfer(from.token, { toEmail: 'a\u0000b@example.test', amountCents: 100 }),
      note: await api.transfer(from.token, { toEmail: to.email, amountCents: 100, note: 'a\u0000b' }),
    }
    for (const [field, res] of Object.entries(attempts)) {
      expect(res.status(), field).toBe(422)
      expect((await res.json()).error.code, field).toBe('VALIDATION')
    }
    expect(await api.balance(from.token)).toBe(START_BALANCE)
  })

  for (const path of ['/api/transactions/%E0%A4%A', '/%E0%A4%A']) {
    test(`the malformed address ${path} gets 400, not a server error`, { tag: '@API-02' }, async ({ request }) => {
      const res = await request.get(path)
      expect(res.status()).toBe(400)
      expect((await res.json()).error.code).toBe('BAD_REQUEST')
    })
  }

  test('responses do not advertise the server framework', { tag: '@SEC-02' }, async ({ request }) => {
    const res = await request.get('/api/health')
    expect(res.headers()['x-powered-by']).toBeUndefined()
  })

  test('unknown API routes get a JSON 404', { tag: '@API-02' }, async ({ request }) => {
    const res = await request.get('/api/does-not-exist')
    expect(res.status()).toBe(404)
    expect((await res.json()).error.code).toBe('NOT_FOUND')
  })
})
