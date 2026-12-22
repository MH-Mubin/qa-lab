# QA Lab: design

A public repository that shows end-to-end software quality work on one small, realistic system. Recruiters should be
able to read the README in two minutes, click a live test report, and clone and run everything with one command.

## 1. The system under test: "Ledger", a small wallet app

A deliberately small app with the kinds of risk real products carry.

| Feature | Rules that make it worth testing |
|---|---|
| Sign up, log in | Password rules; JWT access token (15 min expiry); logout revokes the session server-side |
| Two-factor login | TOTP (RFC 6238), optional per user; codes from the previous/next 30 s window accepted |
| Wallet | Balance stored as integer cents; every user starts with 500.00 (below the daily limit, so the balance and limit boundaries can be tested separately) |
| Transfer money | 0.01 ≤ amount ≤ balance; daily limit 1,000.00; no self-transfer; frozen accounts can't send or receive; `Idempotency-Key` stops double submits |
| History | Own transactions only, paged |
| Live notifications | WebSocket event to the receiver when money arrives |
| Admin | List users, freeze / unfreeze accounts, read the audit log |
| Audit log | Every transfer and admin action writes `actor, action, old_value, new_value, timestamp` in the same DB transaction |

**Stack:** Node.js + Express + TypeScript, PostgreSQL (raw SQL with explicit transactions, so ACID behaviour is
visible), `ws` for WebSockets, a small React page set built with Vite and served by the API. Runs with
`docker compose up` (app + Postgres). Seed data: one admin and two demo users with test-only passwords and a published
demo TOTP secret.

**Fault seeding.** Starting the app with `BUGS=all` (or a list) switches on known defects, each a classic of its kind:

| Id | Defect | Detected by |
|---|---|---|
| `limit-off-by-one` | Daily limit allows 1,000.01 | Boundary value tests |
| `idor-transaction` | Any user can read any transaction by id | Security (BOLA/IDOR) |
| `admin-no-role` | Admin routes only check login, not role | RBAC tests |
| `partial-transfer` | Sender debited even when the credit fails | SQL rollback check |
| `expired-jwt` | Expired tokens still accepted | JWT tests |
| `note-xss` | Transfer note rendered as HTML | UI security test |
| `schema-drift` | `balance` renamed in one response | Contract tests |
| `ws-duplicate` | Notification sent twice | WebSocket test |

A CI job switches the faults on **one at a time** and passes only if **every seeded fault is detected by at least one
failing test** (tests are tagged `@bug:<id>`); a baseline run first proves those tests pass with no faults on. This
proves the tests detect defects, not just that they pass.

## 2. Test layers and tools

| Layer | Tool | What it shows |
|---|---|---|
| Unit | Jest | Transfer rules and TOTP window logic in isolation |
| Contract | Pactum + Jest, JSON Schema (Ajv) | Every endpoint's status codes and response schema; runs first as a fast gate |
| API functional & security | Playwright API | Flows, BVA / equivalence classes / decision tables on transfers, JWT tampering (expired, bad signature, `alg: none`), RBAC, IDOR, session revocation, XSS / SQLi probes |
| Database | Playwright + `pg` | Balances, rollbacks, audit rows and constraints checked with SQL after API calls |
| Real-time | Playwright + `ws` | Delivery, auth on connect, no duplicates, reconnect |
| UI end-to-end | Playwright, Page Object Model | Login + 2FA, transfer, history, admin freeze; Chromium, Firefox, WebKit, plus Pixel and iPhone emulation |
| Accessibility & visual | axe-core, `toHaveScreenshot` | WCAG checks and visual regression on key pages |
| Collections | Postman + Newman | Same API as a shareable collection: environments, pre-request auth script, response-time and schema tests |
| Performance | JMeter | 40 users transferring money, with pass/fail budgets (p95, error rate) and a check that balances still add up; HTML dashboard |
| Security scan | OWASP ZAP (Docker) | Baseline scan of the pages, active scan of every API endpoint; each alert is fixed or ignored with a reason |

Test data: each test signs up its own users through the API, so tests run in parallel without sharing state.

## 3. Repository layout

```
app/          API + web pages, Dockerfile, Jest unit tests
db/           schema.sql
tests/        Playwright: api/, security/, db/, realtime/, e2e/; pages/ (POM); fixtures/; support/
contract/     Pactum + Jest; schemas/
postman/      collection + environment
load/         JMeter plan, budgets
zap/          ZAP rules
docs/         design, OpenAPI description, requirements, traceability matrix, test strategy, plan and cases, bug reports, DoD
.github/      workflows
```

## 4. CI/CD and reports

- **On every push / pull request:** typecheck → Jest → start the stack → contract → Playwright (API, DB,
  real-time, E2E) → Newman; the fault-seeding job runs alongside. Branches run Chromium only (desktop and phone);
  `main` runs every browser.
- **Also on every push:** JMeter load test and ZAP scans, each in its own job. Everything runs nightly on `main` too.
- **Reports on GitHub Pages** (from `main`): Allure report with history (Newman included), JMeter dashboard, ZAP reports,
  API reference, fault-seeding results.
  The README links to them.

## 5. Phases (each one is shippable)

1. **Done:** app + database + Docker, Jest, Playwright UI (POM) and API tests, SQL checks, CI, Allure report on Pages.
2. **Done:** security suite, contract tests (Pactum + Ajv), Newman, WebSockets, fault seeding with its own CI job.
3. **Done:** JMeter, ZAP, accessibility and visual tests, every report on Pages, nightly run.
4. **Done:** requirements with a traceability matrix enforced in CI, test plan, strategy, test cases, bug reports,
   Definition of Done; README polish; a featured QA card on the portfolio and GitHub profile.

## Out of scope

Real payments or real money; Appium / native mobile; hosting the app publicly (recruiters run it with Docker, and the
reports are the public proof); anything from employer projects.
