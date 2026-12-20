// Live notifications over WebSockets at /ws. Browsers can't set headers on a WebSocket, so the access token comes in
// the query string and gets the same session check as the API.
import { IncomingMessage, Server } from 'node:http'
import { Duplex } from 'node:stream'
import { WebSocket, WebSocketServer } from 'ws'
import { authenticate, AuthUser } from './auth/middleware'
import { bug } from './bugs'

export const LOGGED_OUT = 4401

interface Connection {
  socket: WebSocket
  sessionId: string
}

const connections = new Map<number, Set<Connection>>()
const wss = new WebSocketServer({ noServer: true })

function reject(socket: Duplex, status: string) {
  socket.end(`HTTP/1.1 ${status}\r\nConnection: close\r\n\r\n`)
}

async function onUpgrade(req: IncomingMessage, socket: Duplex, head: Buffer) {
  const url = new URL(req.url ?? '/', 'http://localhost')
  if (url.pathname !== '/ws') return reject(socket, '404 Not Found')
  const user = await authenticate(url.searchParams.get('token')).catch(() => null)
  if (!user) return reject(socket, '401 Unauthorized')
  wss.handleUpgrade(req, socket, head, (ws) => register(user, ws))
}

function register(user: AuthUser, socket: WebSocket) {
  const mine = connections.get(user.id) ?? new Set<Connection>()
  const connection = { socket, sessionId: user.sessionId }
  mine.add(connection)
  connections.set(user.id, mine)
  socket.on('close', () => {
    mine.delete(connection)
    if (!mine.size) connections.delete(user.id)
  })
}

export function attachRealtime(server: Server) {
  server.on('upgrade', (req, socket, head) => void onUpgrade(req, socket, head))
}

/** Sends a message to every open connection of one user. */
export function notify(userId: number, message: object) {
  const text = JSON.stringify(message)
  for (const { socket } of connections.get(userId) ?? []) {
    socket.send(text)
    if (bug('ws-duplicate')) socket.send(text)
  }
}

/** Closes the sockets of a session that has just logged out. */
export function closeSession(sessionId: string) {
  for (const mine of connections.values()) {
    for (const { socket, sessionId: id } of mine) if (id === sessionId) socket.close(LOGGED_OUT, 'Logged out')
  }
}
