#!/usr/bin/env node
// Usage: node scripts/zap-annotate.mjs <zap-report.json> <rules.tsv>
//
// Prints one GitHub annotation per ZAP alert (annotations are public; CI logs need sign-in) and adds a table to the
// run's summary. Exits 1 if any alert is not ignored, with a reason, in the rules file.
// Covers: SEC-04
import { appendFileSync, readFileSync } from 'node:fs'

const [reportFile, rulesFile] = process.argv.slice(2)
const rules = new Map(
  readFileSync(rulesFile, 'utf8')
    .split('\n')
    .filter((line) => line && !line.startsWith('#'))
    .map((line) => line.split('\t'))
    .map(([id, level, reason]) => [id, { level, reason }]),
)
const alerts = JSON.parse(readFileSync(reportFile, 'utf8')).site.flatMap((site) => site.alerts)

const escape = (text) => text.replace(/%/g, '%25').replace(/\r/g, '%0D').replace(/\n/g, '%0A')
const cell = (text) => text.replace(/\|/g, '\\|').replace(/\s+/g, ' ')

const lines = [`## OWASP ZAP: ${reportFile.split('/').pop()}`, '', '| Rule | Risk | Alert | Found | Result |', '|---|---|---|---|---|']
let open = 0
for (const alert of alerts) {
  const { level = 'WARN', reason } = rules.get(alert.pluginid) ?? {}
  const ignored = level === 'IGNORE'
  if (!ignored) {
    open++
    const { method, uri, param, attack, evidence } = alert.instances[0] ?? {}
    const detail = [`${method} ${uri}`, param && `param: ${param}`, attack && `attack: ${attack}`, evidence && `evidence: ${evidence}`]
    console.log(
      `::${level === 'FAIL' ? 'error' : 'warning'} title=ZAP ${alert.pluginid}::` +
        escape(`${alert.name} (${alert.riskdesc}, ${alert.count}×) ${detail.filter(Boolean).join(' · ')}`.slice(0, 900)),
    )
  }
  lines.push(`| ${alert.pluginid} | ${alert.riskdesc} | ${cell(alert.name)} | ${alert.count}× | ${ignored ? `Ignored: ${cell(reason)}` : level} |`)
}
if (!alerts.length) lines.push('| | | No alerts | | |')
lines.push('', open ? `**${open} alert(s) to fix or explain.**` : '**No open alerts.**', '')

console.log(lines.join('\n'))
if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, lines.join('\n'))
process.exitCode = open ? 1 : 0
