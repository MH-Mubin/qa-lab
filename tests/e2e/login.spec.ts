import { expect, test } from '../fixtures'
import { DashboardPage } from '../pages/dashboard-page'
import { LoginPage } from '../pages/login-page'
import { PASSWORD, SEED } from '../support/data'
import { totpCode } from '../support/totp'

test('logs in and shows the dashboard with the starting balance', { tag: '@AUTH-02' }, async ({ page, newUser }) => {
  const user = await newUser()
  const login = new LoginPage(page)
  await login.goto()
  await login.logIn(user.email, PASSWORD)

  const dashboard = new DashboardPage(page)
  await expect(page).toHaveURL('/')
  await expect(dashboard.balance).toHaveText('500.00')
  await expect(page.getByText(user.email)).toBeVisible()
})

test('shows an error for a wrong password and stays on the login page', { tag: '@AUTH-02' }, async ({ page, newUser }) => {
  const user = await newUser()
  const login = new LoginPage(page)
  await login.goto()
  await login.logIn(user.email, 'Wr0ngPassword')
  await expect(login.error).toHaveText('Email or password is incorrect.')
  await expect(page).toHaveURL('/login')
})

test('logs in with a two-factor code', { tag: '@AUTH-05' }, async ({ page }) => {
  const login = new LoginPage(page)
  await login.goto()
  await login.logIn(SEED.bob, PASSWORD)
  await expect(login.code).toBeVisible()
  await login.enterCode(await totpCode(SEED.bobTotpSecret))
  await expect(new DashboardPage(page).balance).toBeVisible()
})

test('refuses a wrong two-factor code', { tag: '@AUTH-05' }, async ({ page }) => {
  const login = new LoginPage(page)
  await login.goto()
  await login.logIn(SEED.bob, PASSWORD)
  await login.enterCode('000000')
  await expect(login.error).toHaveText('The code is incorrect or has expired.')
})

test('logging out ends the session, and the dashboard then sends you to login', { tag: '@AUTH-03' }, async ({ page, newUser }) => {
  const user = await newUser()
  const login = new LoginPage(page)
  await login.goto()
  await login.logIn(user.email, PASSWORD)
  const dashboard = new DashboardPage(page)
  await expect(dashboard.balance).toBeVisible()

  await dashboard.logOutButton.click()
  await expect(page).toHaveURL('/login')
  await dashboard.goto()
  await expect(page).toHaveURL('/login')
})

test('the dashboard sends visitors without a session to login', { tag: '@AUTH-02' }, async ({ page }) => {
  await page.goto('/')
  await expect(page).toHaveURL('/login')
})
