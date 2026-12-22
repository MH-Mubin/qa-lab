#!/usr/bin/env node
// Usage: node load/check.mjs [report-dir]
//
// Compares JMeter's dashboard numbers with load/budgets.json. Prints a table (also to the run's summary) and one
// GitHub annotation per breach; exits 1 if any request type is slower than its budget, fails, or is missing.
// Covers: PERF-01
import { appendFileSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

const read = (path) => JSON.parse(readFileSync(path, 'utf8'))
const { errorPct, p95Ms } = read(new URL('./budgets.json', import.meta.url))
const { Total: total, ...stats } = read(join(process.argv[2] ?? 'load-report', 'statistics.json'))

const lines = ['## JMeter load test', '', '| Request | Samples | Errors | p95 | Budget | Requests/s | Result |', '|---|---|---|---|---|---|---|']
let breaches = 0
for (const label of new Set([...Object.keys(p95Ms), ...Object.keys(stats)])) {
  const budget = p95Ms[label]
  const stat = stats[label]
  const p95 = Math.round(stat?.pct2ResTime)
  const problem = !stat
    ? 'never ran'
    : budget === undefined
      ? 'has no budget'
      : stat.errorPct > errorPct
        ? `${stat.errorCount} of ${stat.sampleCount} failed`
        : p95 > budget
          ? `p95 is ${p95} ms, over the ${budget} ms budget`
          : null
  if (problem) {
    breaches++
    console.log(`::error title=Load test::${label}: ${problem}`)
  }
  const cells = stat ? [stat.sampleCount, stat.errorCount, `${p95} ms`, `${budget ?? '?'} ms`, stat.throughput.toFixed(1)] : ['0', '', '', `${budget} ms`, '']
  lines.push(`| ${label} | ${cells.join(' | ')} | ${problem ? `❌ ${problem}` : '✅'} |`)
}

const totals = `${total.sampleCount} requests, ${total.errorCount} failed, ${total.throughput.toFixed(0)}/s, p95 ${Math.round(total.pct2ResTime)} ms`
lines.push('', `**${totals}**`, '')
const each = Object.entries(stats).map(([label, stat]) => `${label} ${Math.round(stat.pct2ResTime)} ms`)
console.log(`::notice title=Load test::${totals} (${each.join(', ')})`)
console.log(lines.join('\n'))
if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, lines.join('\n'))
process.exitCode = breaches ? 1 : 0
