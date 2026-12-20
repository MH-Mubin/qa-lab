import { randomUUID } from 'node:crypto'
import { spec } from 'pactum'

export const PASSWORD = 'Passw0rd!'
export const ADMIN = 'admin@qa-lab.test'
export const TWO_FACTOR_USER = 'bob@qa-lab.test'

export interface User {
  id: number
  email: string
  token: string
}

export const bearer = (token: string) => ({ Authorization: `Bearer ${token}` })

export const login = (email: string): Promise<string> =>
  spec().post('/api/auth/login').withJson({ email, password: PASSWORD }).expectStatus(200).returns('token')

/** Signs up a fresh user and logs them in. */
export async function newUser(): Promise<User> {
  const email = `contract-${randomUUID().slice(0, 12)}@example.test`
  const id: number = await spec().post('/api/auth/signup').withJson({ email, password: PASSWORD }).expectStatus(201).returns('id')
  return { id, email, token: await login(email) }
}
