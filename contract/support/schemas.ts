import Ajv2020 from 'ajv/dist/2020'
import addFormats from 'ajv-formats'
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

const SCHEMA_DIR = join(__dirname, '..', 'schemas')
const BASE = 'https://mh-mubin.github.io/qa-lab/schemas/'

const ajv = new Ajv2020({ allErrors: true, strict: true })
addFormats(ajv)
for (const file of readdirSync(SCHEMA_DIR)) ajv.addSchema(JSON.parse(readFileSync(join(SCHEMA_DIR, file), 'utf8')))

/** Validates a value against schemas/<name>.json; returns readable errors, empty when it matches. */
export function schemaErrors(name: string, value: unknown): string[] {
  const validate = ajv.getSchema(`${BASE}${name}.json`)
  if (!validate) throw new Error(`No schema named ${name}`)
  if (validate(value)) return []
  return (validate.errors ?? []).map((e) => `${e.instancePath || '(root)'} ${e.message}${e.params ? ' ' + JSON.stringify(e.params) : ''}`)
}

export const schemaNames = () => readdirSync(SCHEMA_DIR).map((file) => file.replace(/\.json$/, ''))
