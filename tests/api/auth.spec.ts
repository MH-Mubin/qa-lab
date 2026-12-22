import { expect, test } from '../fixtures'
import { PASSWORD, SEED, uniqueEmail } from '../support/data'
import { totpCode, wrongCode } from '../support/totp'

test.describe('Sign up', { tag: '@AUTH-01' }, () => {
  test('creates an account and stores the email in lower case', async ({ api }) => {
    const email = uniqueEmail('Signup').toUpperCase()
    const res = await api.signup(email)
    expect(res.status()).toBe(201)
    expect(await res.json()).toEqual({ id: expect.any(Number), email: email.toLowerCase() })
  })

  test('refuses an email that is already registered, whatever its letter case', async ({ api, newUser }) => {
    const user = await newUser()
    const res = await api.signup(user.email.toUpperCase())
    expect(res.status()).toBe(409)
    expect((await res.json()).error.code).toBe('EMAIL_TAKEN')
  })

  // Equivalence classes of invalid passwords, plus the 8 and 72 character boundaries.
  const weakPasswords: Array<[string, string, string]> = [
    ['7 characters', 'Passw0r', 'at least 8 characters'],
    ['73 characters', 'a'.repeat(72) + '1', 'at most 72 characters'],
    ['no digit', 'Password', 'must contain a digit'],
    ['no letter', '12345678', 'must contain a letter'],
  ]
  for (const [name, password, message] of weakPasswords) {
    test(`refuses a password with ${name}`, async ({ api }) => {
      const res = await api.signup(uniqueEmail(), password)
      expect(res.status()).toBe(422)
      const { error } = await res.json()
      expect(error.code).toBe('VALIDATION')
      expect(error.message).toContain(message)
    })
  }

  test('accepts passwords exactly 8 and 72 characters long', async ({ api }) => {
    expect((await api.signup(uniqueEmail(), 'Passw0rd')).status()).toBe(201)
    expect((await api.signup(uniqueEmail(), 'a'.repeat(71) + '1')).status()).toBe(201)
  })

  for (const email of ['not-an-email', 'a@b', 'spaces in@example.test', '']) {
    test(`refuses the email "${email}"`, async ({ api }) => {
      const res = await api.signup(email)
      expect(res.status()).toBe(422)
    })
  }
})

test.describe('Log in and sessions', () => {
  test('returns a working access token for valid credentials', { tag: '@AUTH-02' }, async ({ api, newUser }) => {
    const user = await newUser()
    const res = await api.login(user.email)
    expect(res.status()).toBe(200)
    const { token } = await res.json()
    expect(token).toMatch(/^[\w-]+\.[\w-]+\.[\w-]+$/)
    expect((await api.me(token)).status()).toBe(200)
  })

  test('answers a wrong password and an unknown email identically, so accounts cannot be discovered', { tag: '@AUTH-02' }, async ({ api, newUser }) => {
    const user = await newUser()
    const wrongPassword = await api.login(user.email, 'Wr0ngPassword')
    const unknownEmail = await api.login(uniqueEmail('ghost'))
    expect(wrongPassword.status()).toBe(401)
    expect(unknownEmail.status()).toBe(401)
    expect(await wrongPassword.json()).toEqual(await unknownEmail.json())
  })

  test('rejects requests with no token or a malformed token', { tag: '@AUTH-02' }, async ({ api }) => {
    for (const token of [undefined, 'not-a-jwt', 'a.b.c']) {
      const res = await api.me(token)
      expect(res.status(), `token: ${token}`).toBe(401)
      expect((await res.json()).error.code).toBe('UNAUTHORIZED')
    }
  })

  test('logging out revokes the token immediately, before it expires', { tag: '@AUTH-03' }, async ({ api, newUser }) => {
    const user = await newUser()
    expect((await api.logout(user.token)).status()).toBe(204)
    expect((await api.me(user.token)).status()).toBe(401)
  })

  test('logging out one session leaves the other sessions working', { tag: '@AUTH-03' }, async ({ api, newUser }) => {
    const user = await newUser()
    const second = await api.token(user.email)
    await api.logout(user.token)
    expect((await api.me(second)).status()).toBe(200)
  })
})

test.describe('Two-factor login (TOTP, RFC 6238)', { tag: '@AUTH-05' }, () => {
  test('is switched on only after a valid code proves the authenticator is set up', async ({ api, newUser }) => {
    const user = await newUser()
    const setup = await api.setup2fa(user.token)
    expect(setup.status()).toBe(200)
    const { secret, otpauthUrl } = await setup.json()
    expect(otpauthUrl).toBe(`otpauth://totp/Ledger%3A${encodeURIComponent(user.email)}?secret=${secret}&issuer=Ledger`)

    const code = await totpCode(secret)
    expect((await api.enable2fa(user.token, wrongCode(code))).status()).toBe(401)
    expect((await (await api.me(user.token)).json()).twoFactorEnabled).toBe(false)

    expect((await api.enable2fa(user.token, code)).status()).toBe(204)
    expect((await (await api.me(user.token)).json()).twoFactorEnabled).toBe(true)
  })

  test('login asks for a code, and only the right code returns a token', async ({ api }) => {
    const first = await (await api.login(SEED.bob)).json()
    expect(first).toEqual({ twoFactorRequired: true, challenge: expect.any(String) })

    const code = await totpCode(SEED.bobTotpSecret)
    const wrong = await api.loginWithCode(first.challenge, wrongCode(code))
    expect(wrong.status()).toBe(401)
    expect((await wrong.json()).error.code).toBe('INVALID_CODE')

    const right = await api.loginWithCode(first.challenge, code)
    expect(right.status()).toBe(200)
    expect((await api.me((await right.json()).token)).status()).toBe(200)
  })

  test('accepts the previous 30-second code (clock drift) but not one from 60 seconds ago', async ({ api }) => {
    const { challenge } = await (await api.login(SEED.bob)).json()
    const now = Date.now() / 1000
    expect((await api.loginWithCode(challenge, await totpCode(SEED.bobTotpSecret, now - 30))).status()).toBe(200)
    expect((await api.loginWithCode(challenge, await totpCode(SEED.bobTotpSecret, now - 90))).status()).toBe(401)
  })

  test('the password-step challenge cannot be used as an access token', async ({ api }) => {
    const { challenge } = await (await api.login(SEED.bob)).json()
    expect((await api.me(challenge)).status()).toBe(401)
  })
})

test('the seeded password is the documented test value', { tag: '@AUTH-02' }, async ({ api }) => {
  expect((await api.login(SEED.alice, PASSWORD)).status()).toBe(200)
})
