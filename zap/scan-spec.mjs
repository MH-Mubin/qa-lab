// Turns docs/openapi.yaml (as JSON on stdin) into the copy ZAP scans (JSON on stdout).
// - Logout is dropped: it would end the scan's own session.
// - Response bodies are dropped and the version lowered: ZAP only needs the requests, and reads 3.0 most reliably.
import { readFileSync } from 'node:fs'

const spec = JSON.parse(readFileSync(0, 'utf8'))
spec.openapi = '3.0.3'
delete spec.info.summary
delete spec.paths['/api/auth/logout']

const responses = [spec.components.responses]
for (const path of Object.values(spec.paths)) for (const operation of Object.values(path)) responses.push(operation.responses)
for (const group of responses) for (const response of Object.values(group)) delete response.content

console.log(JSON.stringify(spec, null, 2))
