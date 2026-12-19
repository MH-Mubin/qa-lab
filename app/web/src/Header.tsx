import { Link, useNavigate } from 'react-router-dom'
import { api, Me, session } from './api'

export function Header({ me }: { me: Me }) {
  const navigate = useNavigate()
  async function logOut() {
    await api('/auth/logout', { method: 'POST' }).catch(() => undefined)
    session.clear()
    navigate('/login', { replace: true })
  }
  return (
    <header className="header">
      <Link to="/" className="brand">
        Ledger
      </Link>
      <nav aria-label="Main">
        <Link to="/">Dashboard</Link>
        {me.role === 'admin' && <Link to="/admin">Admin</Link>}
      </nav>
      <span className="who">{me.email}</span>
      <button type="button" className="ghost" onClick={logOut}>
        Log out
      </button>
    </header>
  )
}
