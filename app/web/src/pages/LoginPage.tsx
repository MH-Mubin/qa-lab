import { FormEvent, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { api, ApiError, session } from '../api'

type LoginResult = { token: string } | { twoFactorRequired: true; challenge: string }

export function LoginPage() {
  const navigate = useNavigate()
  const [challenge, setChallenge] = useState<string | null>(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    setBusy(true)
    setError('')
    try {
      const result = challenge
        ? await api<{ token: string }>('/auth/login/2fa', { body: { challenge, code: form.get('code') } })
        : await api<LoginResult>('/auth/login', { body: { email: form.get('email'), password: form.get('password') } })
      if ('token' in result) {
        session.set(result.token)
        navigate('/', { replace: true })
      } else {
        setChallenge(result.challenge)
      }
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Something went wrong.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <main className="auth">
      <h1>Log in to Ledger</h1>
      <form onSubmit={submit} className="card">
        {challenge ? (
          <label>
            Authentication code
            <input name="code" inputMode="numeric" autoComplete="one-time-code" pattern="\d{6}" required autoFocus />
          </label>
        ) : (
          <>
            <label>
              Email
              <input name="email" type="email" autoComplete="username" required />
            </label>
            <label>
              Password
              <input name="password" type="password" autoComplete="current-password" required />
            </label>
          </>
        )}
        {error && <p role="alert" className="error">{error}</p>}
        <button type="submit" disabled={busy}>
          {challenge ? 'Verify' : 'Log in'}
        </button>
      </form>
      <p>
        New here? <Link to="/signup">Create an account</Link>
      </p>
    </main>
  )
}
