import bcrypt from 'bcryptjs'
import { pool } from './db'

// Demo accounts with test-only credentials, published in the README.
export const SEED_PASSWORD = 'Passw0rd!'
const USERS = [
  { email: 'admin@qa-lab.test', role: 'admin', totpSecret: null },
  { email: 'alice@qa-lab.test', role: 'user', totpSecret: null },
  { email: 'bob@qa-lab.test', role: 'user', totpSecret: 'GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ' },
]

export async function seed() {
  const hash = await bcrypt.hash(SEED_PASSWORD, 10)
  for (const user of USERS) {
    await pool.query(
      `INSERT INTO users (email, password_hash, role, totp_secret, totp_enabled)
       VALUES ($1, $2, $3, $4, $5) ON CONFLICT (email) DO NOTHING`,
      [user.email, hash, user.role, user.totpSecret, user.totpSecret !== null],
    )
  }
}
