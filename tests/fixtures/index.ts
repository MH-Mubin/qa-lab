import { expect, test as base } from '@playwright/test'
import { ApiClient } from '../support/api-client'
import { PASSWORD, SEED, uniqueEmail } from '../support/data'
import { Db } from '../support/db'

export interface TestUser {
  id: number
  email: string
  token: string
}

interface TestFixtures {
  api: ApiClient
  /** Signs up a brand-new user and logs them in. */
  newUser: (prefix?: string) => Promise<TestUser>
  adminToken: string
}

interface WorkerFixtures {
  db: Db
}

export const test = base.extend<TestFixtures, WorkerFixtures>({
  db: [
    async ({}, use) => {
      const db = new Db()
      await use(db)
      await db.close()
    },
    { scope: 'worker' },
  ],
  api: async ({ request }, use) => {
    await use(new ApiClient(request))
  },
  newUser: async ({ api }, use) => {
    await use(async (prefix = 'user') => {
      const email = uniqueEmail(prefix)
      const res = await api.signup(email, PASSWORD)
      expect(res.status(), `sign up ${email}`).toBe(201)
      const { id } = await res.json()
      return { id, email, token: await api.token(email) }
    })
  },
  adminToken: async ({ api }, use) => {
    await use(await api.token(SEED.admin))
  },
})

export { expect }
