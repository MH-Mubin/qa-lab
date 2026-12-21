import type { RequestHandler } from 'express'

// Everything the app loads comes from its own origin, so the policy can be strict: no inline script, no third
// parties, no framing. connect-src 'self' also covers the same-origin WebSocket.
const CONTENT_SECURITY_POLICY = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self'",
  "img-src 'self' data:",
  "connect-src 'self'",
  "font-src 'self'",
  "object-src 'none'",
  "base-uri 'none'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join('; ')

const HEADERS: Record<string, string> = {
  'Content-Security-Policy': CONTENT_SECURITY_POLICY,
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'no-referrer',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), payment=()',
  'Cross-Origin-Opener-Policy': 'same-origin',
  'Cross-Origin-Resource-Policy': 'same-origin',
  'Cross-Origin-Embedder-Policy': 'require-corp',
}

/** Browser protections on every response; API responses also must not be cached (they carry tokens and balances). */
export const securityHeaders: RequestHandler = (req, res, next) => {
  res.set(HEADERS)
  if (req.path.startsWith('/api')) res.set('Cache-Control', 'no-store')
  next()
}
