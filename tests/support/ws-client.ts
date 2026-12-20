import WebSocket from 'ws'

export interface Notification {
  type: string
  transaction: { id: number; fromEmail: string; toEmail: string; amountCents: number; note: string; createdAt: string }
  balanceCents: number
}

export class HandshakeRefused extends Error {
  constructor(readonly status: number) {
    super(`WebSocket handshake refused with HTTP ${status}`)
  }
}

/** A test-side WebSocket client that records every notification it receives. */
export class NotificationClient {
  readonly messages: Notification[] = []
  /** Resolves with the close code when the connection ends. */
  readonly closed: Promise<number>

  private constructor(private readonly socket: WebSocket) {
    socket.on('message', (data) => this.messages.push(JSON.parse(String(data))))
    socket.on('error', () => undefined)
    this.closed = new Promise((resolve) => socket.on('close', (code) => resolve(code)))
  }

  /** Opens a connection; rejects with HandshakeRefused when the server answers the upgrade with an HTTP error. */
  static connect(baseURL: string, token: string | null): Promise<NotificationClient> {
    const url = new URL('/ws', baseURL)
    url.protocol = url.protocol.replace('http', 'ws')
    if (token !== null) url.searchParams.set('token', token)
    return new Promise((resolve, reject) => {
      const socket = new WebSocket(url)
      socket.once('open', () => resolve(new NotificationClient(socket)))
      socket.once('unexpected-response', (_req, res) => reject(new HandshakeRefused(res.statusCode ?? 0)))
      socket.once('error', reject)
    })
  }

  close() {
    this.socket.close()
  }
}

/** Proving that something does NOT arrive needs a wait; 750 ms is far above the server's local send latency. */
export const quietPeriod = () => new Promise((resolve) => setTimeout(resolve, 750))
