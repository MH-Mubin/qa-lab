import { expect, test } from '../fixtures'
import { AdminPage } from '../pages/admin-page'
import { DashboardPage } from '../pages/dashboard-page'
import { useSession } from '../support/session'

test('an admin freezes an account and that user can no longer send money', { tag: ['@ADM-02', '@TRF-05'] }, async ({ page, api, newUser, adminToken }) => {
  const [user, other] = [await newUser('frozen'), await newUser()]
  await useSession(page, adminToken)
  const admin = new AdminPage(page)
  await admin.goto()

  await admin.search.fill(user.email)
  await expect(admin.userRow(user.email)).toContainText('Active')
  await admin.freezeButton(user.email).click()
  await expect(admin.userRow(user.email)).toContainText('Frozen')
  await expect(admin.unfreezeButton(user.email)).toBeVisible()
  await expect(admin.auditLog.getByRole('row').filter({ hasText: `account.freeze user #${user.id}` })).toBeVisible()

  const res = await api.transfer(user.token, { toEmail: other.email, amountCents: 100 })
  expect((await res.json()).error.code).toBe('ACCOUNT_FROZEN')
})

test('a frozen user sees that their account is frozen', { tag: '@TRF-05' }, async ({ page, api, newUser, adminToken }) => {
  const user = await newUser()
  await api.freeze(adminToken, user.id, true)
  await useSession(page, user.token)
  await new DashboardPage(page).goto()
  await expect(page.getByText('This account is frozen.')).toBeVisible()
})

test('a regular user cannot open the admin page and has no Admin link', { tag: '@ADM-01' }, async ({ page, newUser }) => {
  const user = await newUser()
  await useSession(page, user.token)
  const dashboard = new DashboardPage(page)
  await dashboard.goto()
  await expect(dashboard.balance).toBeVisible()
  await expect(dashboard.adminLink).toHaveCount(0)

  const admin = new AdminPage(page)
  await admin.goto()
  await expect(admin.noAccess).toHaveText("You don't have access to this page.")
  await expect(admin.users).toHaveCount(0)
})
