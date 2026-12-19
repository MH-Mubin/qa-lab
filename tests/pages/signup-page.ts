import { Locator, Page } from '@playwright/test'

export class SignupPage {
  readonly email: Locator
  readonly password: Locator
  readonly createButton: Locator
  readonly error: Locator

  constructor(readonly page: Page) {
    this.email = page.getByLabel('Email', { exact: true })
    this.password = page.getByLabel('Password', { exact: true })
    this.createButton = page.getByRole('button', { name: 'Create account' })
    this.error = page.getByRole('alert')
  }

  async goto() {
    await this.page.goto('/signup')
  }

  async signUp(email: string, password: string) {
    await this.email.fill(email)
    await this.password.fill(password)
    await this.createButton.click()
  }
}
