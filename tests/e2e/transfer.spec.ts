import { expect, test } from '../fixtures'
import { DashboardPage } from '../pages/dashboard-page'
import { START_BALANCE } from '../support/data'
import { useSession } from '../support/session'

test('sending money updates the balance and the activity list', { tag: '@TRF-01' }, async ({ page, api, newUser }) => {
  const [sender, recipient] = [await newUser('sender'), await newUser('recipient')]
  await useSession(page, sender.token)
  const dashboard = new DashboardPage(page)
  await dashboard.goto()

  await dashboard.sendMoney(recipient.email, '12.34', 'Lunch')
  await expect(dashboard.success).toHaveText(`Sent 12.34 to ${recipient.email}.`)
  await expect(dashboard.balance).toHaveText('487.66')
  await expect(dashboard.activityRow('Lunch')).toContainText(recipient.email)
  await expect(dashboard.activityRow('Lunch')).toContainText('−12.34')

  // Cross-check the other side through the API.
  expect(await api.balance(recipient.token)).toBe(START_BALANCE + 1234)
})

test('the recipient sees the money arrive', { tag: '@TRF-01' }, async ({ page, api, newUser }) => {
  const [sender, recipient] = [await newUser('sender'), await newUser('recipient')]
  await api.transfer(sender.token, { toEmail: recipient.email, amountCents: 2500, note: 'Tickets' })
  await useSession(page, recipient.token)
  const dashboard = new DashboardPage(page)
  await dashboard.goto()
  await expect(dashboard.balance).toHaveText('525.00')
  await expect(dashboard.activityRow('Tickets')).toContainText('+25.00')
})

test('refuses a transfer above the balance and leaves it unchanged', { tag: '@TRF-02' }, async ({ page, newUser }) => {
  const [sender, recipient] = [await newUser('sender'), await newUser('recipient')]
  await useSession(page, sender.token)
  const dashboard = new DashboardPage(page)
  await dashboard.goto()

  await dashboard.sendMoney(recipient.email, '500.01')
  await expect(dashboard.error).toHaveText('Your balance is too low for this transfer.')
  await expect(dashboard.balance).toHaveText('500.00')
})

test('shows a clear message for an amount that is not a valid number', { tag: '@TRF-02' }, async ({ page, newUser }) => {
  const [sender, recipient] = [await newUser('sender'), await newUser('recipient')]
  await useSession(page, sender.token)
  const dashboard = new DashboardPage(page)
  await dashboard.goto()

  await dashboard.sendMoney(recipient.email, '1.234')
  await expect(dashboard.error).toHaveText('Amount must be a whole number of cents, at least 1.')
})

test('the recipient’s dashboard updates live when money arrives, without a reload', { tag: '@RT-01' }, async ({ page, api, newUser }) => {
  const [sender, recipient] = [await newUser('sender'), await newUser('recipient')]
  await useSession(page, recipient.token)
  const dashboard = new DashboardPage(page)
  await dashboard.goto()
  await expect(dashboard.live).toBeVisible()

  await api.transfer(sender.token, { toEmail: recipient.email, amountCents: 1999, note: 'Live!' })

  await expect(dashboard.incoming).toHaveText(`Received 19.99 from ${sender.email}.`)
  await expect(dashboard.balance).toHaveText('519.99')
  await expect(dashboard.activityRow('Live!')).toContainText('+19.99')
})
