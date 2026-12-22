// Covers: ADM-01, ADM-02, AUD-01, API-01
import { spec } from 'pactum'
import { ADMIN, bearer, login, newUser } from '../support/users'

describe('Admin contract', () => {
  let adminToken: string
  beforeAll(async () => {
    adminToken = await login(ADMIN)
  })

  test('GET /api/admin/users → 200 admin-user-list', async () => {
    await newUser()
    await spec().get('/api/admin/users').withHeaders(bearer(adminToken)).expectStatus(200).expect('schema', 'admin-user-list')
  })

  test('GET /api/admin/users as a regular user → 403 error', async () => {
    const user = await newUser()
    await spec().get('/api/admin/users').withHeaders(bearer(user.token)).expectStatus(403).expect('schema', 'error')
  })

  test('POST /api/admin/users/:id/freeze → 200 admin-user', async () => {
    const user = await newUser()
    await spec()
      .post(`/api/admin/users/${user.id}/freeze`)
      .withHeaders(bearer(adminToken))
      .withJson({ frozen: true })
      .expectStatus(200)
      .expect('schema', 'admin-user')
      .expectJsonLike({ id: user.id, frozen: true })
  })

  test.each([
    ['a non-boolean flag', 422, { frozen: 'yes' }],
    ['an unknown user', 404, { frozen: true }],
  ])('POST /api/admin/users/:id/freeze with %s → %i error', async (name, status, body) => {
    const user = await newUser()
    const id = name === 'an unknown user' ? 2_000_000_000 : user.id
    await spec().post(`/api/admin/users/${id}/freeze`).withHeaders(bearer(adminToken)).withJson(body).expectStatus(status).expect('schema', 'error')
  })

  test('GET /api/admin/audit → 200 audit-list', async () => {
    const user = await newUser()
    await spec().post(`/api/admin/users/${user.id}/freeze`).withHeaders(bearer(adminToken)).withJson({ frozen: true }).expectStatus(200)
    await spec().get('/api/admin/audit').withHeaders(bearer(adminToken)).expectStatus(200).expect('schema', 'audit-list')
  })
})
