const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export function checkEmail(email: unknown): string | null {
  if (typeof email !== 'string' || email.length > 254 || !EMAIL.test(email)) return 'Enter a valid email address.'
  return null
}

/** bcrypt ignores bytes after 72, so longer passwords are refused rather than silently truncated. */
export function checkPassword(password: unknown): string | null {
  if (typeof password !== 'string' || password.length < 8) return 'Password must be at least 8 characters.'
  if (password.length > 72) return 'Password must be at most 72 characters.'
  if (!/[A-Za-z]/.test(password)) return 'Password must contain a letter.'
  if (!/\d/.test(password)) return 'Password must contain a digit.'
  return null
}
