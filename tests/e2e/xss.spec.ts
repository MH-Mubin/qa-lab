import { expect, test } from '../fixtures'
import { DashboardPage } from '../pages/dashboard-page'
import { useSession } from '../support/session'

test('a note containing HTML is shown as plain text and its script never runs', { tag: ['@bug:note-xss', '@SEC-01', '@TRF-06'] }, async ({ page, api, newUser }) => {
  const [sender, recipient] = [await newUser('attacker'), await newUser('victim')]
  const payload = '<img src=x onerror="window.__xss = true">'
  await api.transfer(sender.token, { toEmail: recipient.email, amountCents: 100, note: payload })

  await useSession(page, recipient.token)
  const dashboard = new DashboardPage(page)
  await dashboard.goto()

  await expect(dashboard.activityRow(sender.email)).toContainText(payload)
  await expect(dashboard.activity.locator('img')).toHaveCount(0)
  expect(await page.evaluate(() => (window as unknown as { __xss?: boolean }).__xss)).toBeUndefined()
})
