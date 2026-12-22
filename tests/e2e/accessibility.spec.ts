import { expect, test } from '../fixtures'
import { AdminPage } from '../pages/admin-page'
import { DashboardPage } from '../pages/dashboard-page'
import { LoginPage } from '../pages/login-page'
import { SignupPage } from '../pages/signup-page'
import { expectAccessible } from '../support/axe'
import { PASSWORD, SEED } from '../support/data'
import { useSession } from '../support/session'

// Every screen, in the states people really see it: empty, filled, after a success and after an error.
test.describe('WCAG 2.2 AA', { tag: ['@a11y', '@A11Y-01'] }, () => {
  test('login, before and after a wrong password', async ({ page }) => {
    const login = new LoginPage(page)
    await login.goto()
    await expect(login.logInButton).toBeVisible()
    await expectAccessible(page)
    await login.logIn('nobody@example.test', 'Wr0ngPassword')
    await expect(login.error).toBeVisible()
    await expectAccessible(page)
  })

  test('login, two-factor step', async ({ page }) => {
    const login = new LoginPage(page)
    await login.goto()
    await login.logIn(SEED.bob, PASSWORD)
    await expect(login.code).toBeVisible()
    await expectAccessible(page)
  })

  test('signup with a refused password', async ({ page }) => {
    const signup = new SignupPage(page)
    await signup.goto()
    await signup.signUp('someone@example.test', 'short')
    await expect(signup.error).toBeVisible()
    await expectAccessible(page)
  })

  test('dashboard: new account, after a transfer, and after a refused one', async ({ page, newUser }) => {
    const [user, other] = [await newUser(), await newUser()]
    await useSession(page, user.token)
    const dashboard = new DashboardPage(page)
    await dashboard.goto()
    await expect(page.getByText('No transactions yet.')).toBeVisible()
    await expectAccessible(page)
    await dashboard.sendMoney(other.email, '12.50', 'A fairly long note, so the table is wider than a phone screen')
    await expect(dashboard.success).toBeVisible()
    await expect(dashboard.activityRow('A fairly long note')).toBeVisible()
    await expectAccessible(page)
    await dashboard.sendMoney('nobody@example.test', '1.00')
    await expect(dashboard.error).toBeVisible()
    await expectAccessible(page)
  })

  test('admin page with users and the audit log', async ({ page, api, newUser, adminToken }) => {
    const [user, other] = [await newUser(), await newUser()]
    await api.transfer(user.token, { toEmail: other.email, amountCents: 100 })
    await useSession(page, adminToken)
    const admin = new AdminPage(page)
    await admin.goto()
    await expect(admin.auditLog.getByRole('row').nth(1)).toBeVisible()
    await expectAccessible(page)
  })
})
