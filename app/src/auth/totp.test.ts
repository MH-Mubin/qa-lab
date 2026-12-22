// Covers: AUTH-05
import { base32Decode, base32Encode, totp, verifyTotp } from './totp'

// RFC 6238 Appendix B, SHA-1, last 6 of the 8 published digits.
describe('totp: RFC 6238 test vectors', () => {
  const key = Buffer.from('12345678901234567890', 'ascii')
  it.each([
    [59, '287082'],
    [1111111109, '081804'],
    [1111111111, '050471'],
    [1234567890, '005924'],
    [2000000000, '279037'],
    [20000000000, '353130'],
  ])('time %i → %s', (time, code) => {
    expect(totp(key, time)).toBe(code)
  })
})

describe('base32', () => {
  it('decodes the well-known demo secret', () => {
    expect(base32Decode('JBSWY3DPEHPK3PXP').toString('hex')).toBe(Buffer.from('Hello!\xde\xad\xbe\xef', 'latin1').toString('hex'))
  })
  it('round-trips random bytes', () => {
    const bytes = Buffer.from([0, 1, 2, 250, 251, 252, 253, 254, 255, 7])
    expect(base32Decode(base32Encode(bytes))).toEqual(bytes)
  })
  it('rejects characters outside the alphabet', () => {
    expect(() => base32Decode('ABC1')).toThrow()
  })
})

describe('verifyTotp window', () => {
  const secret = base32Encode(Buffer.from('12345678901234567890', 'ascii'))
  const key = base32Decode(secret)
  const now = 1_700_000_015
  it.each([
    ['current step', 0, true],
    ['previous step', -30, true],
    ['next step', 30, true],
    ['two steps old', -60, false],
    ['two steps ahead', 60, false],
  ])('%s', (_name, offset, ok) => {
    expect(verifyTotp(secret, totp(key, now + offset), now)).toBe(ok)
  })
  it.each(['', '12345', '1234567', 'abcdef'])('rejects malformed code %p', (code) => {
    expect(verifyTotp(secret, code, now)).toBe(false)
  })
})
