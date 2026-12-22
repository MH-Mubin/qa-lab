import { randomUUID } from 'node:crypto'
import { expect, test } from '../fixtures'
import { SEED } from '../support/data'
import { HandshakeRefused, NotificationClient, quietPeriod } from '../support/ws-client'

test('the recipient is notified exactly once, with the transaction and their new balance', { tag: ['@bug:ws-duplicate', '@RT-01'] }, async ({ api, newUser, listen }) => {
  const [sender, recipient] = [await newUser(), await newUser()]
  const inbox = await listen(recipient.token)

  const sent = await (await api.transfer(sender.token, { toEmail: recipient.email, amountCents: 4200, note: 'live' })).json()

  await expect.poll(() => inbox.messages.length).toBe(1)
  expect(inbox.messages[0]).toEqual({ type: 'transfer.received', transaction: sent, balanceCents: 54_200 })
  await quietPeriod()
  expect(inbox.messages).toHaveLength(1)
})

test('the sender and other users are not notified', { tag: '@RT-01' }, async ({ api, newUser, listen }) => {
  const [sender, recipient, bystander] = [await newUser(), await newUser(), await newUser()]
  const [senderInbox, bystanderInbox] = [await listen(sender.token), await listen(bystander.token)]
  const recipientInbox = await listen(recipient.token)

  await api.transfer(sender.token, { toEmail: recipient.email, amountCents: 100 })

  await expect.poll(() => recipientInbox.messages.length).toBe(1)
  await quietPeriod()
  expect(senderInbox.messages).toEqual([])
  expect(bystanderInbox.messages).toEqual([])
})

test('every open tab and device of the recipient is notified', { tag: '@RT-01' }, async ({ api, newUser, listen }) => {
  const [sender, recipient] = [await newUser(), await newUser()]
  const secondSession = await api.token(recipient.email)
  const inboxes = [await listen(recipient.token), await listen(recipient.token), await listen(secondSession)]

  await api.transfer(sender.token, { toEmail: recipient.email, amountCents: 100 })

  for (const inbox of inboxes) await expect.poll(() => inbox.messages.length).toBe(1)
})

test('a refused transfer sends no notification', { tag: '@RT-01' }, async ({ api, newUser, listen }) => {
  const [sender, recipient] = [await newUser(), await newUser()]
  const inbox = await listen(recipient.token)
  expect((await api.transfer(sender.token, { toEmail: recipient.email, amountCents: 50_001 })).status()).toBe(422)
  await quietPeriod()
  expect(inbox.messages).toEqual([])
})

test('replaying a transfer with the same idempotency key does not notify again', { tag: ['@RT-01', '@TRF-07'] }, async ({ api, newUser, listen }) => {
  const [sender, recipient] = [await newUser(), await newUser()]
  const inbox = await listen(recipient.token)
  const key = randomUUID()
  await api.transfer(sender.token, { toEmail: recipient.email, amountCents: 100 }, key)
  await api.transfer(sender.token, { toEmail: recipient.email, amountCents: 100 }, key)
  await expect.poll(() => inbox.messages.length).toBe(1)
  await quietPeriod()
  expect(inbox.messages).toHaveLength(1)
})

test.describe('Connecting', { tag: '@RT-01' }, () => {
  test('is refused with 401 without a valid access token', async ({ baseURL, api, newUser }) => {
    const user = await newUser()
    const revoked = await api.token(user.email)
    await api.logout(revoked)
    const { challenge } = await (await api.login(SEED.bob)).json()

    for (const [name, token] of [['no token', null], ['garbage', 'a.b.c'], ['revoked session', revoked], ['2FA challenge', challenge]] as const) {
      const attempt = NotificationClient.connect(baseURL!, token)
      await expect(attempt, name).rejects.toBeInstanceOf(HandshakeRefused)
      await expect(attempt, name).rejects.toMatchObject({ status: 401 })
    }
  })

  test("logging out closes that session's connection with code 4401 and leaves other sessions connected", { tag: '@AUTH-03' }, async ({ api, newUser, listen }) => {
    const user = await newUser()
    const other = await api.token(user.email)
    const [thisSession, otherSession] = [await listen(user.token), await listen(other)]

    await api.logout(user.token)

    expect(await thisSession.closed).toBe(4401)
    const sender = await newUser()
    await api.transfer(sender.token, { toEmail: user.email, amountCents: 100 })
    await expect.poll(() => otherSession.messages.length).toBe(1)
  })

  test('after reconnecting, later notifications arrive on the new connection only', async ({ api, newUser, listen }) => {
    const [sender, recipient] = [await newUser(), await newUser()]
    const first = await listen(recipient.token)
    first.close()
    await first.closed
    const second = await listen(recipient.token)

    await api.transfer(sender.token, { toEmail: recipient.email, amountCents: 100 })

    await expect.poll(() => second.messages.length).toBe(1)
    expect(first.messages).toEqual([])
  })
})
