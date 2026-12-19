import { Pool, PoolClient } from 'pg'
import { config } from './config'

export const pool = new Pool({ connectionString: config.databaseUrl })

/** Runs fn inside one database transaction: commits if it resolves, rolls back if it throws. */
export async function tx<T>(fn: (client: PoolClient) => Promise<T>): Promise<T> {
  const client = await pool.connect()
  try {
    await client.query('BEGIN')
    const result = await fn(client)
    await client.query('COMMIT')
    return result
  } catch (error) {
    await client.query('ROLLBACK')
    throw error
  } finally {
    client.release()
  }
}

export const isUniqueViolation = (error: unknown) => (error as { code?: string })?.code === '23505'
