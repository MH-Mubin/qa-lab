// Covers: HIS-02, API-02
import { parseId } from './ids'

describe('parseId', () => {
  it.each([
    ['1', 1],
    ['42', 42],
    ['2147483647', 2147483647],
  ])('accepts %s', (text, id) => {
    expect(parseId(text)).toBe(id)
  })
  // 2147483648 is one past PostgreSQL's integer maximum; 0x10 and 1e3 are numbers to JavaScript but not ids.
  it.each(['0', '-5', '2147483648', '99999999999', '1.5', 'abc', '', '0x10', '1e3', ' 7'])('rejects %p', (text) => {
    expect(parseId(text)).toBeNull()
  })
})
