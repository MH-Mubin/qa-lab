import { expect, test } from '../fixtures'

// Browser protections the server must send. OWASP ZAP's baseline scan checks the same headers.

const CSP =
  "default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; connect-src 'self'; font-src 'self'; " +
  "object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'"

test('pages send a strict Content Security Policy and the other browser protections', { tag: '@SEC-02' }, async ({ request }) => {
  const headers = (await request.get('/')).headers()
  expect(headers['content-security-policy']).toBe(CSP)
  expect(headers['x-content-type-options']).toBe('nosniff')
  expect(headers['x-frame-options']).toBe('DENY')
  expect(headers['referrer-policy']).toBe('no-referrer')
  expect(headers['permissions-policy']).toBe('camera=(), microphone=(), geolocation=(), payment=()')
  expect(headers['cross-origin-opener-policy']).toBe('same-origin')
  expect(headers['cross-origin-resource-policy']).toBe('same-origin')
  expect(headers['cross-origin-embedder-policy']).toBe('require-corp')
})

test('API responses are never cached, since they carry tokens and balances', { tag: '@SEC-02' }, async ({ request }) => {
  const headers = (await request.get('/api/health')).headers()
  expect(headers['cache-control']).toBe('no-store')
  expect(headers['x-content-type-options']).toBe('nosniff')
})

test('static files are protected from content sniffing too', { tag: '@SEC-02' }, async ({ request }) => {
  const html = await (await request.get('/')).text()
  const script = html.match(/src="(\/assets\/[^"]+\.js)"/)?.[1]
  expect(script, 'the page links a script bundle').toBeTruthy()
  const res = await request.get(script!)
  expect(res.status()).toBe(200)
  expect(res.headers()['x-content-type-options']).toBe('nosniff')
})
