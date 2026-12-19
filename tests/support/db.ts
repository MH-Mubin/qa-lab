import { Pool } from 'pg'

/** Direct database access, to check what the API really stored. */
export class Db {
  private readonly pool = new Pool({
    connectionString: process.env.DATABASE_URL ?? 'postgres://ledger:ledger@localhost:5433/ledger',
    max: 2,
  })

  async rows<T = Record<string, any>>(sql: string, params: unknown[] = []): Promise<T[]> {
    return (await this.pool.query(sql, params)).rows
  }

  async row<T = Record<string, any>>(sql: string, params: unknown[] = []): Promise<T | undefined> {
    return (await this.rows<T>(sql, params))[0]
  }

  async balance(userId: number): Promise<number> {
    const found = await this.row<{ balance_cents: number }>('SELECT balance_cents FROM users WHERE id = $1', [userId])
    return found!.balance_cents
  }

  async transactionCount(userId: number): Promise<number> {
    const found = await this.row<{ n: number }>('SELECT count(*)::int AS n FROM transactions WHERE from_user_id = $1 OR to_user_id = $1', [userId])
    return found!.n
  }

  close() {
    return this.pool.end()
  }
}
