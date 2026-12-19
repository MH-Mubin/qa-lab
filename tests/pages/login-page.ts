import { Locator, Page } from '@playwright/test'

export class LoginPage {
  readonly email: Locator
  readonly password: Locator
  readonly logInButton: Locator
  readonly code: Locator
  readonly verifyButton: Locator
  readonly error: Locator

  constructor(readonly page: Page) {
    this.email = page.getByLabel('Email', { exact: true })
    this.password = page.getByLabel('Password', { exact: true })
    this.logInButton = page.getByRole('button', { name: 'Log in' })
    this.code = page.getByLabel('Authentication code')
    this.verifyButton = page.getByRole('button', { name: 'Verify' })
    this.error = page.getByRole('alert')
  }

  async goto() {
    await this.page.goto('/login')
  }

  async logIn(email: string, password: string) {
    await this.email.fill(email)
    await this.password.fill(password)
    await this.logInButton.click()
  }

  async enterCode(code: string) {
    await this.code.fill(code)
    await this.verifyButton.click()
  }
}
