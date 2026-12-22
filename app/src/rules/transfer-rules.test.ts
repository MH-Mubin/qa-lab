// Covers: TRF-02, TRF-03, TRF-04, TRF-05
import { checkTransfer, DAILY_LIMIT_CENTS, TransferCheck } from './transfer-rules'

const sender = { id: 1, balanceCents: 50_000, frozen: false, sentTodayCents: 0 }
const recipient = { id: 2, frozen: false }
const base: TransferCheck = { amountCents: 100, sender, recipient }

// Decision table: one row per rule, in the order the API checks them.
describe('checkTransfer decision table', () => {
  const rows: Array<[string, Partial<TransferCheck>, string | null]> = [
    ['valid transfer', {}, null],
    ['amount is zero', { amountCents: 0 }, 'VALIDATION'],
    ['amount is negative', { amountCents: -1 }, 'VALIDATION'],
    ['amount has fractional cents', { amountCents: 1.5 }, 'VALIDATION'],
    ['amount is a string', { amountCents: '100' }, 'VALIDATION'],
    ['amount is missing', { amountCents: undefined }, 'VALIDATION'],
    ['recipient does not exist', { recipient: null }, 'RECIPIENT_NOT_FOUND'],
    ['sending to yourself', { recipient: { id: 1, frozen: false } }, 'SELF_TRANSFER'],
    ['sender is frozen', { sender: { ...sender, frozen: true } }, 'ACCOUNT_FROZEN'],
    ['recipient is frozen', { recipient: { id: 2, frozen: true } }, 'ACCOUNT_FROZEN'],
    ['amount above balance', { amountCents: 50_001 }, 'INSUFFICIENT_FUNDS'],
    ['amount above daily limit', { sender: { ...sender, balanceCents: 200_000 }, amountCents: DAILY_LIMIT_CENTS + 1 }, 'DAILY_LIMIT'],
  ]
  it.each(rows)('%s', (_name, change, expected) => {
    expect(checkTransfer({ ...base, ...change })).toBe(expected)
  })
})

// Boundary values around the balance (50,000) and the daily limit (100,000).
describe('checkTransfer boundaries', () => {
  it.each([
    [1, null],
    [49_999, null],
    [50_000, null],
    [50_001, 'INSUFFICIENT_FUNDS'],
  ])('balance boundary: %i cents → %s', (amountCents, expected) => {
    expect(checkTransfer({ ...base, amountCents })).toBe(expected)
  })

  const rich = { ...sender, balanceCents: 500_000, sentTodayCents: 60_000 }
  it.each([
    [39_999, null],
    [40_000, null],
    [40_001, 'DAILY_LIMIT'],
  ])('daily limit boundary with 60,000 already sent: %i cents → %s', (amountCents, expected) => {
    expect(checkTransfer({ ...base, sender: rich, amountCents })).toBe(expected)
  })
})

describe('checkTransfer precedence', () => {
  it('reports a frozen account before insufficient funds', () => {
    expect(checkTransfer({ ...base, amountCents: 99_999, sender: { ...sender, frozen: true } })).toBe('ACCOUNT_FROZEN')
  })
  it('reports insufficient funds before the daily limit', () => {
    expect(checkTransfer({ ...base, amountCents: DAILY_LIMIT_CENTS + 1 })).toBe('INSUFFICIENT_FUNDS')
  })
})
