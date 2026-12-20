import { useEffect, useRef, useState } from 'react'
import { session, Transaction } from './api'

export interface TransferNotification {
  type: 'transfer.received'
  transaction: Transaction
  balanceCents: number
}

const LOGGED_OUT = 4401

/**
 * Keeps a WebSocket open while the page is mounted, reconnecting with backoff unless the session has ended.
 * Returns whether the connection is currently open.
 */
export function useNotifications(onMessage: (message: TransferNotification) => void) {
  const [connected, setConnected] = useState(false)
  const handler = useRef(onMessage)
  handler.current = onMessage

  useEffect(() => {
    let socket: WebSocket | null = null
    let timer: number | undefined
    let attempt = 0
    let stopped = false

    const connect = () => {
      const token = session.get()
      if (!token || stopped) return
      const scheme = location.protocol === 'https:' ? 'wss' : 'ws'
      socket = new WebSocket(`${scheme}://${location.host}/ws?token=${encodeURIComponent(token)}`)
      socket.onopen = () => {
        attempt = 0
        setConnected(true)
      }
      socket.onmessage = (event) => handler.current(JSON.parse(event.data))
      socket.onclose = (event) => {
        setConnected(false)
        if (stopped || event.code === LOGGED_OUT) return
        timer = window.setTimeout(connect, Math.min(10_000, 1000 * 2 ** attempt++))
      }
    }

    connect()
    return () => {
      stopped = true
      window.clearTimeout(timer)
      socket?.close()
    }
  }, [])

  return connected
}
