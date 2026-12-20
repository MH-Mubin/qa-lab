import { handler, request } from 'pactum'
import { schemaErrors } from './schemas'

export const BASE_URL = process.env.BASE_URL ?? 'http://localhost:8080'
request.setBaseUrl(BASE_URL)
request.setDefaultTimeout(10_000)

// .expect('schema', 'me') checks the response body against schemas/me.json with Ajv.
try {
  handler.addExpectHandler('schema', ({ res, data }) => {
    const errors = schemaErrors(data, res.json)
    if (errors.length) throw new Error(`Response does not match schema "${data}":\n  ${errors.join('\n  ')}\nBody: ${JSON.stringify(res.json)}`)
  })
} catch {
  // Already registered by an earlier test file in this worker.
}
