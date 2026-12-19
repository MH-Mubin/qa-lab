import { Locator, Page } from '@playwright/test'

export class AdminPage {
  readonly search: Locator
  readonly users: Locator
  readonly auditLog: Locator
  readonly noAccess: Locator

  constructor(readonly page: Page) {
    this.search = page.getByLabel('Search users')
    this.users = page.getByRole('table', { name: 'Users' })
    this.auditLog = page.getByRole('table', { name: 'Audit log' })
    this.noAccess = page.getByRole('alert')
  }

  async goto() {
    await this.page.goto('/admin')
  }

  userRow(email: string) {
    return this.users.getByRole('row').filter({ hasText: email })
  }

  freezeButton(email: string) {
    return this.page.getByRole('button', { name: `Freeze ${email}`, exact: true })
  }

  unfreezeButton(email: string) {
    return this.page.getByRole('button', { name: `Unfreeze ${email}`, exact: true })
  }
}
