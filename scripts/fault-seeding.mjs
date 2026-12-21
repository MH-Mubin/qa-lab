#!/usr/bin/env node
// Fault seeding: proves the test suites detect every seeded fault.
//
//   1. Baseline: with no faults switched on, every detector test (tagged @bug:<id>) must pass.
//   2. For each fault in app/src/bugs.json: restart the app with only that fault on, check /api/health reports it, run the
//      tests tagged @bug:<id>, and require at least one of them to fail.
//
// One fault at a time, so no fault can hide or fake another's detection. Needs the docker compose stack running and the
// tests/ and contract/ packages installed. Prints a Markdown table (also to $GITHUB_STEP_SUMMARY)
// and writes fault-seeding.json, which CI publishes next to the test report; exits 1 if any fault
// goes undetected or the baseline fails.
import { execSync, spawnSync } from 'node:child_process'
import { appendFileSync, mkdtempSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = fileURLToPath(new URL('..', import.meta.url))
const BASE_URL = process.env.BASE_URL ?? 'http://localhost:8080'
const catalog = JSON.parse(readFileSync(join(ROOT, 'app/src/bugs.json'), 'utf8'))
const ids = Object.keys(catalog)

/** Every source file under dir, to see which tool has detectors for a tag. */
function sources(dir) {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name)
    if (name === 'node_modules' || name.startsWith('.')) return []
    return statSync(path).isDirectory() ? sources(path) : name.endsWith('.ts') ? [readFileSync(path, 'utf8')] : []
  })
}
const playwrightSource = sources(join(ROOT, 'tests')).join('\n')
const jestSource = sources(join(ROOT, 'contract')).join('\n')

function startApp(bugs) {
  execSync('docker compose up -d --wait app', { cwd: ROOT, env: { ...process.env, BUGS: bugs }, stdio: 'ignore' })
}

async function bugsReported() {
  return (await (await fetch(`${BASE_URL}/api/health`)).json()).bugsEnabled
}

/** Runs the Playwright tests whose tags match; returns { total, failed: [titles] }. */
function runPlaywright(grep) {
  const run = spawnSync('npx', ['playwright', 'test', '--project=api', '--project=chromium', `--grep="${grep}"`, '--reporter=json', '--retries=0'], {
    cwd: join(ROOT, 'tests'),
    encoding: 'utf8',
    shell: true,
    maxBuffer: 256 * 1024 * 1024,
  })
  const report = JSON.parse(run.stdout.slice(run.stdout.indexOf('{')))
  const failed = []
  let total = 0
  const walk = (suite) => {
    for (const spec of suite.specs ?? []) {
      for (const t of spec.tests) {
        total++
        if (t.status === 'unexpected') failed.push(`${spec.title} [${t.projectName}]`)
      }
    }
    for (const child of suite.suites ?? []) walk(child)
  }
  for (const suite of report.suites ?? []) walk(suite)
  return { total, failed }
}

/** Runs the Jest contract tests whose names match; returns { total, failed: [titles] }. */
function runJest(pattern) {
  const out = join(mkdtempSync(join(tmpdir(), 'fault-seeding-')), 'jest.json')
  spawnSync('npx', ['jest', '--ci', `--testNamePattern="${pattern}"`, '--json', `--outputFile="${out}"`], {
    cwd: join(ROOT, 'contract'),
    encoding: 'utf8',
    shell: true,
  })
  const report = JSON.parse(readFileSync(out, 'utf8'))
  const results = report.testResults.flatMap((file) => file.assertionResults).filter((t) => ['passed', 'failed'].includes(t.status))
  return { total: results.length, failed: results.filter((t) => t.status === 'failed').map((t) => t.fullName) }
}

function runDetectors(id) {
  const tag = id ? `@bug:${id}` : '@bug:'
  const parts = []
  if (playwrightSource.includes(tag)) parts.push(runPlaywright(id ? `${tag}(\\s|$)` : tag))
  if (jestSource.includes(tag)) parts.push(runJest(tag))
  return { total: parts.reduce((n, p) => n + p.total, 0), failed: parts.flatMap((p) => p.failed) }
}

const lines = ['## Fault seeding', '']
let ok = true

// 1. Baseline
startApp('')
const baseline = runDetectors(null)
const baselineOk = baseline.total > 0 && baseline.failed.length === 0
ok &&= baselineOk
lines.push(
  `Baseline, no faults switched on: ${baseline.total} detector tests, ${baseline.failed.length} failed — ${baselineOk ? '✅ all pass' : '❌ ' + baseline.failed.join('; ')}`,
  '',
  '| Seeded fault | What it breaks | Detector tests | Failed | Result |',
  '|---|---|---|---|---|',
)

// 2. One fault at a time
const faults = []
for (const id of ids) {
  startApp(id)
  const reported = await bugsReported()
  const { total, failed } = runDetectors(id)
  let result
  if (reported.join() !== id) result = `❌ app reported [${reported.join(', ')}]`
  else if (total === 0) result = '❌ no detector tests'
  else if (failed.length === 0) result = '❌ not detected'
  else result = '✅ detected'
  ok &&= result.startsWith('✅')
  faults.push({ id, breaks: catalog[id], detected: result.startsWith('✅'), detectors: total, failedDetectors: failed })
  lines.push(`| \`${id}\` | ${catalog[id]} | ${total} | ${failed.length} | ${result} |`)
  console.error(`${id}: ${result}${failed.length ? ' by ' + failed.join('; ') : ''}`)
}
startApp('')

lines.push('', ok ? `**All ${ids.length} seeded faults were detected.**` : '**A fault went undetected or the baseline failed.**', '')
writeFileSync(
  join(ROOT, 'fault-seeding.json'),
  JSON.stringify({ commit: process.env.GITHUB_SHA, date: new Date().toISOString(), detected: faults.filter((f) => f.detected).length, seeded: faults.length, faults }, null, 2),
)
const markdown = lines.join('\n')
console.log(markdown)
if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, markdown)
process.exit(ok ? 0 : 1)
