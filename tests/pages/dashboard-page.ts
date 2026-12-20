import { Locator, Page } from '@playwright/test'

export class DashboardPage {
  readonly balance: Locator
  readonly recipient: Locator
  readonly amount: Locator
  readonly note: Locator
  readonly sendButton: Locator
  readonly success: Locator
  readonly incoming: Locator
  readonly live: Locator
  readonly error: Locator
  readonly activity: Locator
  readonly logOutButton: Locator
  readonly adminLink: Locator

  constructor(readonly page: Page) {
    this.balance = page.getByLabel('Balance amount')
    this.recipient = page.getByLabel('Recipient email')
    this.amount = page.getByLabel('Amount', { exact: true })
    this.note = page.getByLabel('Note (optional)')
    this.sendButton = page.getByRole('button', { name: 'Send' })
    this.success = page.getByRole('status').filter({ hasText: 'Sent ' })
    this.incoming = page.getByRole('status').filter({ hasText: 'Received ' })
    this.live = page.getByText('Live', { exact: true })
    this.error = page.getByRole('alert')
    this.activity = page.getByRole('table', { name: 'Recent activity' })
    this.logOutButton = page.getByRole('button', { name: 'Log out' })
    this.adminLink = page.getByRole('link', { name: 'Admin' })
  }

  async goto() {
    await this.page.goto('/')
  }

  async sendMoney(to: string, amount: string, note = '') {
    await this.recipient.fill(to)
    await this.amount.fill(amount)
    await this.note.fill(note)
    await this.sendButton.click()
  }

  activityRow(text: string) {
    return this.activity.getByRole('row').filter({ hasText: text })
  }
}
