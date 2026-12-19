import { useCallback, useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { api, ApiError, Me, session } from './api'

/** Loads the logged-in user; sends the visitor to /login when there is no valid session. */
export function useMe() {
  const navigate = useNavigate()
  const [me, setMe] = useState<Me | null>(null)

  const reload = useCallback(async () => {
    try {
      setMe(await api<Me>('/me'))
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) navigate('/login', { replace: true })
      else throw error
    }
  }, [navigate])

  useEffect(() => {
    if (!session.get()) navigate('/login', { replace: true })
    else void reload()
  }, [navigate, reload])

  return { me, reload }
}
