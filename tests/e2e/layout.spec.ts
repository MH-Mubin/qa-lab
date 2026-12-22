import { expect, Page } from '@playwright/test'
import { test } from '../fixtures'
import { AdminPage } from '../pages/admin-page'
import { DashboardPage } from '../pages/dashboard-page'
import { useFixedData } from '../support/fixed-data'
import { useSession } from '../support/session'

/** Wide tables must scroll inside their card; the page itself should never scroll sideways. */
async function expectNoSidewaysScroll(page: Page) {
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
  expect(overflow, 'page is wider than the screen').toBeLessThanOrEqual(0)
}

test('the dashboard fits the screen width', { tag: '@UI-01' }, async ({ page, api, newUser }) => {
  const [user, other] = [await newUser(), await newUser()]
  await api.transfer(user.token, { toEmail: other.email, amountCents: 100, note: 'A fairly long note to widen the activity table' })
  await useSession(page, user.token)
  const dashboard = new DashboardPage(page)
  await dashboard.goto()
  await expect(dashboard.activity).toBeVisible()
  await expectNoSidewaysScroll(page)
})

test('the transfer form stays inside its card', { tag: '@UI-01' }, async ({ page }) => {
  await useFixedData(page, 'alice')
  const dashboard = new DashboardPage(page)
  await dashboard.goto()
  const card = (await page.getByRole('region', { name: 'Send money' }).boundingBox())!
  for (const field of [dashboard.recipient, dashboard.amount, dashboard.note, dashboard.sendButton]) {
    const box = (await field.boundingBox())!
    expect(box.x + box.width, `right edge of ${field}`).toBeLessThan(card.x + card.width)
  }
})

test('the admin page fits the screen width, even with long audit entries', { tag: '@UI-01' }, async ({ page, api, newUser, adminToken }) => {
  const [user, other] = [await newUser(), await newUser()]
  await api.transfer(user.token, { toEmail: other.email, amountCents: 100 })
  await useSession(page, adminToken)
  const admin = new AdminPage(page)
  await admin.goto()
  await expect(admin.auditLog.getByRole('row').nth(1)).toBeVisible()
  await expectNoSidewaysScroll(page)
})
