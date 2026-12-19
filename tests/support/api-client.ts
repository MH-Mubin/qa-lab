import { APIRequestContext, expect } from '@playwright/test'
import { PASSWORD } from './data'

/** Thin wrapper over the Ledger API. Every method returns the raw response so tests assert on status and body. */
export class ApiClient {
  constructor(private readonly request: APIRequestContext) {}

  private headers(token?: string, extra: Record<string, string> = {}) {
    return { ...(token ? { Authorization: `Bearer ${token}` } : {}), ...extra }
  }

  signup(email: string, password = PASSWORD) {
    return this.request.post('/api/auth/signup', { data: { email, password } })
  }

  login(email: string, password = PASSWORD) {
    return this.request.post('/api/auth/login', { data: { email, password } })
  }

  loginWithCode(challenge: string, code: string) {
    return this.request.post('/api/auth/login/2fa', { data: { challenge, code } })
  }

  /** Logs in and returns the access token, failing the test if login doesn't succeed. */
  async token(email: string, password = PASSWORD): Promise<string> {
    const res = await this.login(email, password)
    expect(res.status(), `login as ${email}`).toBe(200)
    return (await res.json()).token
  }

  logout(token: string) {
    return this.request.post('/api/auth/logout', { headers: this.headers(token) })
  }

  setup2fa(token: string) {
    return this.request.post('/api/auth/2fa/setup', { headers: this.headers(token) })
  }

  enable2fa(token: string, code: string) {
    return this.request.post('/api/auth/2fa/enable', { headers: this.headers(token), data: { code } })
  }

  me(token?: string) {
    return this.request.get('/api/me', { headers: this.headers(token) })
  }

  async balance(token: string): Promise<number> {
    const res = await this.me(token)
    expect(res.status()).toBe(200)
    return (await res.json()).balanceCents
  }

  transfer(token: string, data: Record<string, unknown>, idempotencyKey?: string) {
    const extra: Record<string, string> = idempotencyKey ? { 'Idempotency-Key': idempotencyKey } : {}
    return this.request.post('/api/transfers', { headers: this.headers(token, extra), data })
  }

  transactions(token: string, page?: number | string) {
    return this.request.get('/api/transactions', { headers: this.headers(token), params: page === undefined ? {} : { page } })
  }

  transaction(token: string, id: number | string) {
    return this.request.get(`/api/transactions/${id}`, { headers: this.headers(token) })
  }

  adminUsers(token: string, q = '') {
    return this.request.get('/api/admin/users', { headers: this.headers(token), params: { q } })
  }

  freeze(token: string, userId: number, frozen: boolean) {
    return this.request.post(`/api/admin/users/${userId}/freeze`, { headers: this.headers(token), data: { frozen } })
  }

  audit(token: string) {
    return this.request.get('/api/admin/audit', { headers: this.headers(token) })
  }
}
