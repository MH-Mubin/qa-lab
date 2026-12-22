import { expect, test } from '../fixtures'
import { AdminPage } from '../pages/admin-page'
import { DashboardPage } from '../pages/dashboard-page'
import { LoginPage } from '../pages/login-page'
import { SignupPage } from '../pages/signup-page'
import { useFixedData } from '../support/fixed-data'

// Compares each screen with its approved screenshot in __screenshots__/<browser>/. To accept a deliberate change,
// delete the old screenshot and push: CI takes a new one and commits it.
test.describe('Screens look as approved', { tag: ['@visual', '@UI-01'] }, () => {
  test.use({ timezoneId: 'UTC', locale: 'en-US' })

  test('login', async ({ page }) => {
    const login = new LoginPage(page)
    await login.goto()
    await expect(login.logInButton).toBeVisible()
    await expect(page).toHaveScreenshot('login.png', { fullPage: true })
  })

  test('signup with a refused password', async ({ page }) => {
    const signup = new SignupPage(page)
    await signup.goto()
    await signup.signUp('someone@example.test', 'short')
    await expect(signup.error).toBeVisible()
    await expect(page).toHaveScreenshot('signup-error.png', { fullPage: true })
  })

  test('dashboard', async ({ page }) => {
    await useFixedData(page, 'alice')
    const dashboard = new DashboardPage(page)
    await dashboard.goto()
    await expect(dashboard.live).toBeVisible()
    await expect(dashboard.activityRow('Coffee')).toBeVisible()
    await expect(page).toHaveScreenshot('dashboard.png', { fullPage: true })
  })

  test('admin page', async ({ page }) => {
    await useFixedData(page, 'admin')
    const admin = new AdminPage(page)
    await admin.goto()
    await expect(admin.auditLog.getByRole('row').nth(1)).toBeVisible()
    await expect(page).toHaveScreenshot('admin.png', { fullPage: true })
  })
})
