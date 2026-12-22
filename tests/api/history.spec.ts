import { expect, test } from '../fixtures'

test('history lists money sent and received, newest first', { tag: '@HIS-01' }, async ({ api, newUser }) => {
  const [me, other] = [await newUser(), await newUser()]
  await api.transfer(me.token, { toEmail: other.email, amountCents: 100, note: 'first' })
  await api.transfer(other.token, { toEmail: me.email, amountCents: 200, note: 'second' })
  const body = await (await api.transactions(me.token)).json()
  expect(body).toMatchObject({ page: 1, pageSize: 10, total: 2 })
  expect(body.items.map((t: { note: string }) => t.note)).toEqual(['second', 'first'])
})

test('history is paged 10 at a time', { tag: '@HIS-01' }, async ({ api, newUser }) => {
  const [me, other] = [await newUser(), await newUser()]
  for (let i = 1; i <= 12; i++) await api.transfer(me.token, { toEmail: other.email, amountCents: i, note: `#${i}` })
  const page1 = await (await api.transactions(me.token, 1)).json()
  const page2 = await (await api.transactions(me.token, 2)).json()
  const page3 = await (await api.transactions(me.token, 3)).json()
  expect(page1.items).toHaveLength(10)
  expect(page1.items[0].note).toBe('#12')
  expect(page2.items.map((t: { note: string }) => t.note)).toEqual(['#2', '#1'])
  expect(page3.items).toEqual([])
  expect(page1.total).toBe(12)
})

for (const page of ['0', '-1', '1.5', 'abc', '99999999999999999999']) {
  test(`refuses page=${page}`, { tag: '@HIS-01' }, async ({ api, newUser }) => {
    const me = await newUser()
    expect((await api.transactions(me.token, page)).status()).toBe(422)
  })
}

test('history never includes other people’s transactions', { tag: '@HIS-01' }, async ({ api, newUser }) => {
  const [a, b, me] = [await newUser(), await newUser(), await newUser()]
  await api.transfer(a.token, { toEmail: b.email, amountCents: 100 })
  expect((await (await api.transactions(me.token)).json()).total).toBe(0)
})

test.describe('Reading one transaction', { tag: '@HIS-02' }, () => {
  test('both sides can read it', async ({ api, newUser }) => {
    const [a, b] = [await newUser(), await newUser()]
    const { id } = await (await api.transfer(a.token, { toEmail: b.email, amountCents: 100 })).json()
    expect((await api.transaction(a.token, id)).status()).toBe(200)
    expect((await api.transaction(b.token, id)).status()).toBe(200)
  })

  test('anyone else gets the same 404 as for an id that does not exist (no IDOR, no id probing)', { tag: '@bug:idor-transaction' }, async ({ api, newUser }) => {
    const [a, b, stranger] = [await newUser(), await newUser(), await newUser()]
    const { id } = await (await api.transfer(a.token, { toEmail: b.email, amountCents: 100 })).json()
    const someoneElses = await api.transaction(stranger.token, id)
    const missing = await api.transaction(stranger.token, 2_000_000_000)
    expect(someoneElses.status()).toBe(404)
    expect(await someoneElses.json()).toEqual(await missing.json())
  })

  for (const id of ['abc', '0', '-5', '99999999999']) {
    test(`an invalid id "${id}" is a 404, not a server error`, async ({ api, newUser }) => {
      const me = await newUser()
      expect((await api.transaction(me.token, id)).status()).toBe(404)
    })
  }
})
