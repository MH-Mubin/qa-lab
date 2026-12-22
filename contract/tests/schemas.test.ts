// Covers: API-01
import { schemaErrors, schemaNames } from '../support/schemas'

// The schemas are only a safety net if they are strict. These checks need no server.

const transaction = { id: 1, fromEmail: 'a@example.test', toEmail: 'b@example.test', amountCents: 1, note: '', createdAt: '2026-12-20T10:00:00.000Z' }
const me = { id: 1, email: 'a@example.test', role: 'user', balanceCents: 0, frozen: false, twoFactorEnabled: false }

test('every schema compiles', () => {
  for (const name of schemaNames()) expect(() => schemaErrors(name, null)).not.toThrow()
})

test('a valid body passes', () => {
  expect(schemaErrors('transaction', transaction)).toEqual([])
  expect(schemaErrors('me', me)).toEqual([])
})

test.each([
  ['an extra field', { ...me, passwordHash: 'x' }],
  ['a renamed field (balanceCents → balance)', (({ balanceCents, ...rest }) => ({ ...rest, balance: balanceCents }))(me)],
  ['a number sent as a string', { ...me, id: '1' }],
  ['a negative balance', { ...me, balanceCents: -1 }],
  ['an unknown role', { ...me, role: 'superuser' }],
])('the me schema rejects %s', (_name, body) => {
  expect(schemaErrors('me', body)).not.toEqual([])
})

test.each([
  ['a zero amount', { ...transaction, amountCents: 0 }],
  ['fractional cents', { ...transaction, amountCents: 1.5 }],
  ['a 141-character note', { ...transaction, note: 'n'.repeat(141) }],
  ['a date that is not ISO 8601', { ...transaction, createdAt: '20/12/2026' }],
  ['an invalid email', { ...transaction, toEmail: 'not-an-email' }],
])('the transaction schema rejects %s', (_name, body) => {
  expect(schemaErrors('transaction', body)).not.toEqual([])
})

test('a page may hold at most 10 transactions', () => {
  const page = { items: Array(11).fill(transaction), page: 1, pageSize: 10, total: 11 }
  expect(schemaErrors('transaction-page', page)).not.toEqual([])
})
