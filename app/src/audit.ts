import { PoolClient } from 'pg'

export interface AuditEntry {
  actorId: number
  action: string
  entity: 'user' | 'transaction'
  entityId: number
  oldValue?: unknown
  newValue?: unknown
}

/** Call with the same client as the change, so the entry commits or rolls back with it. */
export async function writeAudit(client: PoolClient, entry: AuditEntry) {
  await client.query(
    'INSERT INTO audit_log (actor_id, action, entity, entity_id, old_value, new_value) VALUES ($1, $2, $3, $4, $5, $6)',
    [entry.actorId, entry.action, entry.entity, entry.entityId, JSON.stringify(entry.oldValue ?? null), JSON.stringify(entry.newValue ?? null)],
  )
}
