import { expect, test } from '../fixtures'
import { decodePayload, signHs256, unsigned } from '../support/jwt'

// Each test forges a token and checks the API refuses it. The first test proves the forging helper itself is right,
// so a refusal in the others is down to the tampering, not to a broken helper.

const now = () => Math.floor(Date.now() / 1000)

test('control: re-signing an untouched payload with the real secret is accepted', { tag: '@AUTH-04' }, async ({ api, newUser }) => {
  const user = await newUser()
  expect((await api.me(signHs256(decodePayload(user.token)))).status()).toBe(200)
})

test('an expired token is refused', { tag: ['@bug:expired-jwt', '@AUTH-04'] }, async ({ api, newUser }) => {
  const user = await newUser()
  const expired = signHs256({ ...decodePayload(user.token), iat: now() - 3600, exp: now() - 60 })
  const res = await api.me(expired)
  expect(res.status()).toBe(401)
  expect((await res.json()).error.code).toBe('UNAUTHORIZED')
})

test('a token signed with another secret is refused', { tag: '@AUTH-04' }, async ({ api, newUser }) => {
  const user = await newUser()
  expect((await api.me(signHs256(decodePayload(user.token), 'guessed-secret'))).status()).toBe(401)
})

test('an unsigned token ("alg": "none") is refused', { tag: '@AUTH-04' }, async ({ api, newUser }) => {
  const user = await newUser()
  expect((await api.me(unsigned(decodePayload(user.token)))).status()).toBe(401)
})

test("changing the user id inside a token breaks its signature", { tag: '@AUTH-04' }, async ({ api, newUser }) => {
  const [me, victim] = [await newUser(), await newUser()]
  const [header, , signature] = me.token.split('.')
  const payload = Buffer.from(JSON.stringify({ ...decodePayload(me.token), sub: String(victim.id) })).toString('base64url')
  expect((await api.me(`${header}.${payload}.${signature}`)).status()).toBe(401)
})

test("a correctly signed token cannot use another user's session", { tag: '@AUTH-04' }, async ({ api, newUser }) => {
  const [me, victim] = [await newUser(), await newUser()]
  // Even with the secret, pairing the victim's id with my session id must fail: sessions belong to one user.
  const forged = signHs256({ ...decodePayload(me.token), sub: String(victim.id) })
  expect((await api.me(forged)).status()).toBe(401)
})
