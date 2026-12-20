import { createHmac } from 'node:crypto'

// The test-only secret from docker-compose.yml; tests forge tokens with it to probe the server's checks.
export const JWT_SECRET = process.env.JWT_SECRET ?? 'local-test-secret-not-for-production'

const encode = (value: object) => Buffer.from(JSON.stringify(value)).toString('base64url')

export function decodePayload(token: string): Record<string, unknown> {
  return JSON.parse(Buffer.from(token.split('.')[1], 'base64url').toString())
}

export function signHs256(payload: object, secret = JWT_SECRET): string {
  const body = `${encode({ alg: 'HS256', typ: 'JWT' })}.${encode(payload)}`
  return `${body}.${createHmac('sha256', secret).update(body).digest('base64url')}`
}

export function unsigned(payload: object): string {
  return `${encode({ alg: 'none', typ: 'JWT' })}.${encode(payload)}.`
}
