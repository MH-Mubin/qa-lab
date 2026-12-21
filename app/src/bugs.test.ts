import { BUG_IDS, parseBugs } from './bugs'

describe('parseBugs', () => {
  it.each([undefined, '', '   '])('switches nothing on for %p', (value) => {
    expect(parseBugs(value).size).toBe(0)
  })
  it('switches every bug on for "all"', () => {
    expect([...parseBugs('all')]).toEqual(BUG_IDS)
  })
  it('reads a comma-separated list, ignoring spaces', () => {
    expect([...parseBugs(' idor-transaction , ws-duplicate ')]).toEqual(['idor-transaction', 'ws-duplicate'])
  })
  it('refuses an unknown id instead of silently running without it', () => {
    expect(() => parseBugs('idor-transaction,typo-bug')).toThrow('Unknown BUGS: typo-bug')
  })
})

it('the catalog has the 8 seeded faults', () => {
  expect(BUG_IDS).toHaveLength(8)
})
