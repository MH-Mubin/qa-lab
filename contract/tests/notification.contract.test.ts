// Covers: RT-01, API-01
import { spec } from 'pactum'
import WebSocket from 'ws'
import { schemaErrors } from '../support/schemas'
import { BASE_URL } from '../support/setup'
import { bearer, newUser } from '../support/users'

test('the WebSocket transfer notification matches the notification schema', async () => {
  const [from, to] = [await newUser(), await newUser()]
  const url = new URL('/ws', BASE_URL)
  url.protocol = url.protocol.replace('http', 'ws')
  url.searchParams.set('token', to.token)
  const socket = new WebSocket(url)
  await new Promise((resolve, reject) => socket.once('open', resolve).once('error', reject))
  const message = new Promise<unknown>((resolve) => socket.once('message', (data) => resolve(JSON.parse(String(data)))))

  await spec().post('/api/transfers').withHeaders(bearer(from.token)).withJson({ toEmail: to.email, amountCents: 5 }).expectStatus(201)

  expect(schemaErrors('notification', await message)).toEqual([])
  socket.close()
})
