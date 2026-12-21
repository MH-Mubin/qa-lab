import { FormEvent, useCallback, useEffect, useState } from 'react'
import { api, ApiError, formatMoney, Health, toCents, Transaction } from '../api'
import { Header } from '../Header'
import { TableScroll } from '../TableScroll'
import { useMe } from '../useMe'
import { useNotifications } from '../useNotifications'

interface Page {
  items: Transaction[]
  total: number
}

export function DashboardPage() {
  const { me, reload } = useMe()
  const [history, setHistory] = useState<Page | null>(null)
  const [message, setMessage] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null)
  const [busy, setBusy] = useState(false)
  const [incoming, setIncoming] = useState('')
  // Seeded fault note-xss: when switched on, notes are rendered as HTML instead of text.
  const [htmlNotes, setHtmlNotes] = useState(false)

  // Loaded together so the list is never rendered once one way and then the other.
  const loadHistory = useCallback(async () => {
    const [page, health] = await Promise.all([api<Page>('/transactions'), api<Health>('/health')])
    setHtmlNotes(health.bugsEnabled.includes('note-xss'))
    setHistory(page)
  }, [])
  useEffect(() => {
    if (me) void loadHistory()
  }, [me?.id, loadHistory])

  const live = useNotifications(({ transaction }) => {
    setIncoming(`Received ${formatMoney(transaction.amountCents)} from ${transaction.fromEmail}.`)
    void reload()
    void loadHistory()
  })

  async function send(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const formEl = event.currentTarget
    const form = new FormData(formEl)
    const amount = String(form.get('amount'))
    setBusy(true)
    setMessage(null)
    try {
      const sent = await api<Transaction>('/transfers', {
        body: { toEmail: form.get('toEmail'), amountCents: toCents(amount), note: form.get('note') },
        // One key per submit, so a double click or a retried request can't send twice.
        headers: { 'Idempotency-Key': crypto.randomUUID() },
      })
      setMessage({ kind: 'ok', text: `Sent ${formatMoney(sent.amountCents)} to ${sent.toEmail}.` })
      formEl.reset()
      await Promise.all([reload(), loadHistory()])
    } catch (err) {
      setMessage({ kind: 'error', text: err instanceof ApiError ? err.message : 'Something went wrong.' })
    } finally {
      setBusy(false)
    }
  }

  if (!me) return <p className="loading">Loading…</p>
  return (
    <>
      <Header me={me} />
      <main className="page">
        <section className="card balance" aria-labelledby="balance-heading">
          <h2 id="balance-heading">
            Balance {live && <span className="live" title="Updates arrive as they happen">Live</span>}
          </h2>
          <p className="amount" aria-label="Balance amount">
            {formatMoney(me.balanceCents)}
          </p>
          {me.frozen && <p className="badge warn">This account is frozen.</p>}
          {incoming && <p role="status" className="ok">{incoming}</p>}
        </section>

        <section className="card" aria-labelledby="send-heading">
          <h2 id="send-heading">Send money</h2>
          <form onSubmit={send} className="send">
            <label>
              Recipient email
              <input name="toEmail" type="email" required />
            </label>
            <label>
              Amount
              <input name="amount" inputMode="decimal" placeholder="0.00" required />
            </label>
            <label className="wide">
              Note (optional)
              <input name="note" maxLength={140} />
            </label>
            <button type="submit" disabled={busy}>
              Send
            </button>
          </form>
          {message?.kind === 'ok' && <p role="status" className="ok">{message.text}</p>}
          {message?.kind === 'error' && <p role="alert" className="error">{message.text}</p>}
        </section>

        <section className="card" aria-labelledby="activity-heading">
          <h2 id="activity-heading">Recent activity</h2>
          {history && history.items.length === 0 ? (
            <p className="muted">No transactions yet.</p>
          ) : (
            <TableScroll labelledBy="activity-heading">
              <table aria-labelledby="activity-heading">
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>With</th>
                    <th>Note</th>
                    <th className="num">Amount</th>
                  </tr>
                </thead>
                <tbody>
                  {history?.items.map((t) => {
                    const outgoing = t.fromEmail === me.email
                    return (
                      <tr key={t.id}>
                        <td>{new Date(t.createdAt).toLocaleString()}</td>
                        <td>{outgoing ? t.toEmail : t.fromEmail}</td>
                        {htmlNotes ? <td dangerouslySetInnerHTML={{ __html: t.note }} /> : <td>{t.note}</td>}
                        <td className={`num ${outgoing ? 'out' : 'in'}`}>
                          {outgoing ? '−' : '+'}
                          {formatMoney(t.amountCents)}
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </TableScroll>
          )}
        </section>
      </main>
    </>
  )
}
