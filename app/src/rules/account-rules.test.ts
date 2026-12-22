// Covers: AUTH-01
import { checkEmail, checkPassword } from './account-rules'

// Equivalence classes: one representative per class, plus the length boundaries.
describe('checkPassword', () => {
  it.each(['Passw0rd', 'abcdefg1', 'A'.repeat(71) + '1'])('accepts %s', (pw) => {
    expect(checkPassword(pw)).toBeNull()
  })
  it.each([
    ['too short (7)', 'Passw0r', 'at least 8'],
    ['too long (73)', 'A'.repeat(72) + '1', 'at most 72'],
    ['no digit', 'Password', 'digit'],
    ['no letter', '12345678', 'letter'],
    ['not a string', 12345678, 'at least 8'],
  ])('rejects %s', (_name, pw, message) => {
    expect(checkPassword(pw)).toContain(message)
  })
})

describe('checkEmail', () => {
  it.each(['a@b.co', 'first.last+tag@example.test'])('accepts %s', (email) => {
    expect(checkEmail(email)).toBeNull()
  })
  it.each(['', 'no-at-sign', 'a@b', 'a b@c.de', 42, undefined])('rejects %p', (email) => {
    expect(checkEmail(email)).not.toBeNull()
  })
})
