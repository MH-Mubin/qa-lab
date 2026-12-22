import { expect, test } from '../fixtures'
import { DashboardPage } from '../pages/dashboard-page'
import { SignupPage } from '../pages/signup-page'
import { PASSWORD, uniqueEmail } from '../support/data'

test('creates an account and lands on the dashboard', { tag: '@AUTH-01' }, async ({ page }) => {
  const signup = new SignupPage(page)
  await signup.goto()
  await signup.signUp(uniqueEmail('ui'), PASSWORD)
  await expect(page).toHaveURL('/')
  await expect(new DashboardPage(page).balance).toHaveText('500.00')
})

test('explains why a weak password is refused', { tag: '@AUTH-01' }, async ({ page }) => {
  const signup = new SignupPage(page)
  await signup.goto()
  await signup.signUp(uniqueEmail('ui'), 'password')
  await expect(signup.error).toHaveText('Password must contain a digit.')
  await expect(page).toHaveURL('/signup')
})

test('tells you when the email is already registered', { tag: '@AUTH-01' }, async ({ page, newUser }) => {
  const user = await newUser()
  const signup = new SignupPage(page)
  await signup.goto()
  await signup.signUp(user.email, PASSWORD)
  await expect(signup.error).toHaveText('An account with this email already exists.')
})
