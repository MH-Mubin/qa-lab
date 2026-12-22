// Covers: TRF-01, TRF-07, HIS-01, HIS-02, API-01
import { randomUUID } from 'node:crypto'
import { spec } from 'pactum'
import { bearer, newUser } from '../support/users'

describe('Wallet contract', () => {
  test('GET /api/me → 200 me @bug:schema-drift', async () => {
    const user = await newUser()
    await spec().get('/api/me').withHeaders(bearer(user.token)).expectStatus(200).expect('schema', 'me')
  })

  test('POST /api/transfers → 201 transaction, and a replay → 200 with the same transaction', async () => {
    const [from, to] = [await newUser(), await newUser()]
    const key = randomUUID()
    const body = { toEmail: to.email, amountCents: 250, note: 'contract' }
    const first = await spec()
      .post('/api/transfers')
      .withHeaders({ ...bearer(from.token), 'Idempotency-Key': key })
      .withJson(body)
      .expectStatus(201)
      .expect('schema', 'transaction')
      .returns('res.body')
    await spec()
      .post('/api/transfers')
      .withHeaders({ ...bearer(from.token), 'Idempotency-Key': key })
      .withJson(body)
      .expectStatus(200)
      .expect('schema', 'transaction')
      .expectJson(first)
  })

  test.each([
    ['an invalid amount', 422, (to: string) => ({ toEmail: to, amountCents: 0 })],
    ['too little money', 422, (to: string) => ({ toEmail: to, amountCents: 50_001 })],
    ['an unknown recipient', 404, () => ({ toEmail: `nobody-${randomUUID()}@example.test`, amountCents: 1 })],
  ])('POST /api/transfers with %s → %i error', async (_name, status, body) => {
    const [from, to] = [await newUser(), await newUser()]
    await spec().post('/api/transfers').withHeaders(bearer(from.token)).withJson(body(to.email)).expectStatus(status).expect('schema', 'error')
  })

  test('GET /api/transactions → 200 transaction-page', async () => {
    const [from, to] = [await newUser(), await newUser()]
    await spec().post('/api/transfers').withHeaders(bearer(from.token)).withJson({ toEmail: to.email, amountCents: 1 }).expectStatus(201)
    await spec().get('/api/transactions').withHeaders(bearer(from.token)).expectStatus(200).expect('schema', 'transaction-page')
  })

  test('GET /api/transactions?page=0 → 422 error', async () => {
    const user = await newUser()
    await spec().get('/api/transactions').withHeaders(bearer(user.token)).withQueryParams('page', '0').expectStatus(422).expect('schema', 'error')
  })

  test('GET /api/transactions/:id → 200 transaction, or 404 error for anyone else', async () => {
    const [from, to, stranger] = [await newUser(), await newUser(), await newUser()]
    const id = await spec()
      .post('/api/transfers')
      .withHeaders(bearer(from.token))
      .withJson({ toEmail: to.email, amountCents: 1 })
      .expectStatus(201)
      .returns('id')
    await spec().get(`/api/transactions/${id}`).withHeaders(bearer(to.token)).expectStatus(200).expect('schema', 'transaction')
    await spec().get(`/api/transactions/${id}`).withHeaders(bearer(stranger.token)).expectStatus(404).expect('schema', 'error')
  })
})
