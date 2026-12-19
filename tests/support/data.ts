import { randomUUID } from 'node:crypto'

// Must match app/src/seed.ts and the rules in app/src/rules/transfer-rules.ts.
export const PASSWORD = 'Passw0rd!'
export const SEED = {
  admin: 'admin@qa-lab.test',
  alice: 'alice@qa-lab.test',
  bob: 'bob@qa-lab.test',
  bobTotpSecret: 'GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ',
}
export const START_BALANCE = 50_000
export const DAILY_LIMIT = 100_000

/** A fresh address per call, so every test owns its data and tests can run in parallel. */
export const uniqueEmail = (prefix = 'user') => `${prefix}-${randomUUID().slice(0, 12)}@example.test`
