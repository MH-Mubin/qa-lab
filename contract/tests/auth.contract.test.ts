// Covers: AUTH-01, AUTH-02, AUTH-03, AUTH-05, API-01
import { randomUUID } from 'node:crypto'
import { spec } from 'pactum'
import { bearer, newUser, PASSWORD, TWO_FACTOR_USER } from '../support/users'

const JSON_TYPE = 'application/json'

describe('Auth contract', () => {
  test('GET /api/health → 200 health', async () => {
    await spec().get('/api/health').expectStatus(200).expectHeaderContains('content-type', JSON_TYPE).expect('schema', 'health')
  })

  test('POST /api/auth/signup → 201 signup', async () => {
    await spec()
      .post('/api/auth/signup')
      .withJson({ email: `contract-${randomUUID().slice(0, 12)}@example.test`, password: PASSWORD })
      .expectStatus(201)
      .expectHeaderContains('content-type', JSON_TYPE)
      .expect('schema', 'signup')
  })

  test('POST /api/auth/signup with an existing email → 409 error', async () => {
    const user = await newUser()
    await spec().post('/api/auth/signup').withJson({ email: user.email, password: PASSWORD }).expectStatus(409).expect('schema', 'error')
  })

  test('POST /api/auth/signup with a weak password → 422 error', async () => {
    await spec().post('/api/auth/signup').withJson({ email: 'weak@example.test', password: 'short' }).expectStatus(422).expect('schema', 'error')
  })

  test('POST /api/auth/login → 200 login (token)', async () => {
    const user = await newUser()
    await spec().post('/api/auth/login').withJson({ email: user.email, password: PASSWORD }).expectStatus(200).expect('schema', 'login')
  })

  test('POST /api/auth/login for a 2FA user → 200 login (challenge)', async () => {
    await spec()
      .post('/api/auth/login')
      .withJson({ email: TWO_FACTOR_USER, password: PASSWORD })
      .expectStatus(200)
      .expect('schema', 'login')
      .expectJsonLike({ twoFactorRequired: true })
  })

  test('POST /api/auth/login with a wrong password → 401 error', async () => {
    await spec().post('/api/auth/login').withJson({ email: TWO_FACTOR_USER, password: 'Wr0ngPassword' }).expectStatus(401).expect('schema', 'error')
  })

  test('POST /api/auth/login/2fa with a bad challenge → 401 error', async () => {
    await spec().post('/api/auth/login/2fa').withJson({ challenge: 'x', code: '123456' }).expectStatus(401).expect('schema', 'error')
  })

  test('POST /api/auth/2fa/setup → 200 totp-setup', async () => {
    const user = await newUser()
    await spec().post('/api/auth/2fa/setup').withHeaders(bearer(user.token)).expectStatus(200).expect('schema', 'totp-setup')
  })

  test('POST /api/auth/logout → 204 with an empty body', async () => {
    const user = await newUser()
    await spec().post('/api/auth/logout').withHeaders(bearer(user.token)).expectStatus(204).expectBody('')
  })

  test('any endpoint without a token → 401 error', async () => {
    await spec().get('/api/me').expectStatus(401).expect('schema', 'error')
  })
})
