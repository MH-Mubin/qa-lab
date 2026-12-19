const MAX_ID = 2_147_483_647 // largest value of a PostgreSQL integer column

/** A positive whole-number id that fits the database column, or null for anything else. */
export function parseId(text: unknown): number | null {
  if (typeof text !== 'string' || !/^\d{1,10}$/.test(text)) return null
  const id = Number(text)
  return id > 0 && id <= MAX_ID ? id : null
}
