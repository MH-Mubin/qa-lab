import { Page } from '@playwright/test'
import { useSession } from './session'

const alice = { id: 2, email: 'alice@example.test', role: 'user', balanceCents: 48_750, frozen: false }
const admin = { id: 1, email: 'admin@example.test', role: 'admin', balanceCents: 50_000, frozen: false }
const bob = { id: 3, email: 'bob@example.test', role: 'user', balanceCents: 51_250, frozen: true }
const at = (minute: number) => `2026-01-15T09:${String(minute).padStart(2, '0')}:00.000Z`

const transactions = [
  { id: 12, fromEmail: bob.email, toEmail: alice.email, amountCents: 750, note: 'Coffee', createdAt: at(40) },
  { id: 11, fromEmail: alice.email, toEmail: bob.email, amountCents: 2_000, note: 'Dinner, split three ways', createdAt: at(5) },
]
const audit = [
  { id: 8, actorEmail: admin.email, action: 'account.freeze', entity: 'user', entityId: 3, oldValue: { frozen: false }, newValue: { frozen: true }, createdAt: at(50) },
  { id: 7, actorEmail: alice.email, action: '2fa.enable', entity: 'user', entityId: 2, oldValue: { totpEnabled: false }, newValue: { totpEnabled: true }, createdAt: at(30) },
]

/** Logs in as Alice or the admin with made-up API answers, so a page looks exactly the same on every run. */
export async function useFixedData(page: Page, who: 'alice' | 'admin') {
  const answers: Record<string, unknown> = {
    '/api/me': { ...(who === 'admin' ? admin : alice), twoFactorEnabled: false },
    '/api/health': { status: 'ok', bugsEnabled: [] },
    '/api/transactions': { items: transactions, page: 1, pageSize: 10, total: transactions.length },
    '/api/admin/users': [bob, alice, admin],
    '/api/admin/audit': audit,
  }
  await page.route('**/api/**', (route) => {
    const answer = answers[new URL(route.request().url()).pathname]
    return answer ? route.fulfill({ json: answer }) : route.abort()
  })
  await page.routeWebSocket(/\/ws\?/, () => {}) // Accepted but silent, so the page shows "Live".
  await useSession(page, 'fixed-data')
}
