import { useCallback, useEffect, useState } from 'react'
import { AdminUser, api, ApiError, AuditRow, formatMoney } from '../api'
import { Header } from '../Header'
import { TableScroll } from '../TableScroll'
import { useMe } from '../useMe'

export function AdminPage() {
  const { me } = useMe()
  const [query, setQuery] = useState('')
  const [users, setUsers] = useState<AdminUser[]>([])
  const [audit, setAudit] = useState<AuditRow[]>([])
  const [error, setError] = useState('')
  const isAdmin = me?.role === 'admin'

  const load = useCallback(async (q: string) => {
    const [found, entries] = await Promise.all([
      api<AdminUser[]>(`/admin/users?q=${encodeURIComponent(q)}`),
      api<AuditRow[]>('/admin/audit'),
    ])
    setUsers(found)
    setAudit(entries)
  }, [])

  useEffect(() => {
    if (isAdmin) void load(query)
  }, [isAdmin, query, load])

  async function setFrozen(user: AdminUser, frozen: boolean) {
    setError('')
    try {
      await api(`/admin/users/${user.id}/freeze`, { body: { frozen } })
      await load(query)
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Something went wrong.')
    }
  }

  if (!me) return <p className="loading">Loading…</p>
  return (
    <>
      <Header me={me} />
      <main className="page">
        {!isAdmin ? (
          <p role="alert" className="card error">
            You don't have access to this page.
          </p>
        ) : (
          <>
            <section className="card" aria-labelledby="users-heading">
              <h2 id="users-heading">Users</h2>
              <label>
                Search users
                <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="email contains…" />
              </label>
              {error && <p role="alert" className="error">{error}</p>}
              <TableScroll labelledBy="users-heading">
                <table aria-labelledby="users-heading">
                  <thead>
                    <tr>
                      <th>Email</th>
                      <th>Role</th>
                      <th className="num">Balance</th>
                      <th>Status</th>
                      <th>Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {users.map((user) => (
                      <tr key={user.id}>
                        <td>{user.email}</td>
                        <td>{user.role}</td>
                        <td className="num">{formatMoney(user.balanceCents)}</td>
                        <td>{user.frozen ? 'Frozen' : 'Active'}</td>
                        <td>
                          {user.role !== 'admin' && (
                            <button
                              type="button"
                              className="ghost small"
                              aria-label={`${user.frozen ? 'Unfreeze' : 'Freeze'} ${user.email}`}
                              onClick={() => setFrozen(user, !user.frozen)}
                            >
                              {user.frozen ? 'Unfreeze' : 'Freeze'}
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </TableScroll>
            </section>

            <section className="card" aria-labelledby="audit-heading">
              <h2 id="audit-heading">Audit log</h2>
              <TableScroll labelledBy="audit-heading">
                <table aria-labelledby="audit-heading">
                  <thead>
                    <tr>
                      <th>Time</th>
                      <th>Actor</th>
                      <th>Action</th>
                      <th>Change</th>
                    </tr>
                  </thead>
                  <tbody>
                    {audit.map((row) => (
                      <tr key={row.id}>
                        <td>{new Date(row.createdAt).toLocaleString()}</td>
                        <td>{row.actorEmail}</td>
                        <td>
                          {row.action} {row.entity} #{row.entityId}
                        </td>
                        <td className="mono">
                          {JSON.stringify(row.oldValue)} → {JSON.stringify(row.newValue)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </TableScroll>
            </section>
          </>
        )}
      </main>
    </>
  )
}
