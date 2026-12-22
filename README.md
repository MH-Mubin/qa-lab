# QA Lab

End-to-end quality engineering on one small, realistic system: a wallet app called **Ledger**, tested at every layer
from unit rules to SQL rows to five browsers, in CI on every push.

**Live reports**, rebuilt by CI on every push to `main` and every night:
[all tests (Allure)](https://mh-mubin.github.io/qa-lab/) ·
[load test (JMeter)](https://mh-mubin.github.io/qa-lab/load/) ·
security scan (OWASP ZAP): [pages](https://mh-mubin.github.io/qa-lab/security/zap-ui.html), [API](https://mh-mubin.github.io/qa-lab/security/zap-api.html) ·
[API reference](https://mh-mubin.github.io/qa-lab/api/)

**[CI runs](https://github.com/MH-Mubin/qa-lab/actions)** · **[Design](docs/design.md)**

| Layer | Tool | Tests |
|---|---|---|
| Unit rules (decision tables, boundaries, RFC 6238 vectors) | Jest | 75 |
| API contracts: every response and the WebSocket message against strict JSON Schemas | Pactum + Ajv | 39 |
| API: auth, transfers, history, admin | Playwright API | 65 |
| Security: forged JWTs, SQL injection, XSS, browser headers, malformed and oversized requests | Playwright | 23 + 1 in the browser |
| Real-time: WebSocket notifications | Playwright + `ws` | 8 |
| Database: balances, rollbacks, constraints, audit rows | Playwright + `pg` | 10 |
| UI end-to-end with Page Object Model | Playwright | 20 × 5 runs |
| Accessibility: every screen against WCAG 2.2 AA | axe + Playwright | 5 × 5 runs |
| Visual regression: every screen against an approved screenshot | Playwright | 4 × 5 runs |
| One full user journey as a Postman collection | Newman | 23 requests |
| Load: 40 users transferring money, with response-time budgets | JMeter | about 16,000 requests |
| Security scan: the pages, and an active attack on every API endpoint | OWASP ZAP | 2 scans |
| Browsers and devices | Chromium, Firefox, WebKit, Pixel 7, iPhone 14 | |

## Test documentation

Written the way a QA team hands them over, and kept honest by CI.

| Document | What it answers |
|---|---|
| [Requirements](docs/requirements.md) | What Ledger must do, as testable requirements with risk ratings, and which requirement each seeded fault breaks |
| [Traceability matrix](docs/traceability.md) | Which tests prove each requirement. Generated from test tags: CI fails if a requirement has no test, a test has no requirement, or the matrix is out of date |
| [Test strategy](docs/test-strategy.md) | How and why: risk-based layers, test data, environments, flakiness, fault seeding, defect severity |
| [Test plan](docs/test-plan.md) | Scope, test items, entry and exit criteria, suspension, risks and schedule |
| [Test cases](docs/test-cases.md) | Cases from equivalence partitions, boundary values, a decision table and state transitions, each naming the test that automates it |
| [Bug reports](docs/bugs/README.md) | The real defects below: steps, expected and actual results, root cause, fix and regression tests |
| [Definition of Done](docs/definition-of-done.md) | When a change is finished, and what enforces each item |

## Fault seeding: proof the tests detect defects

A passing suite only proves something if it would fail on a broken app. Ledger has eight **seeded faults**, off by
default and switched on with `BUGS=<id>`. On every push, the [fault-seeding check](scripts/fault-seeding.mjs) first runs
the detector tests (tagged `@bug:<id>`) against the clean app, where they must all pass. It then restarts the app with
**one fault at a time** and fails CI unless at least one detector fails for each fault. The latest results are public in
[fault-seeding.json](https://mh-mubin.github.io/qa-lab/fault-seeding.json).

| Seeded fault | What breaks | Detected by |
|---|---|---|
| `limit-off-by-one` | The daily limit lets 1,000.01 through | API boundary test |
| `idor-transaction` | Any user can read any transaction by id | API access test |
| `admin-no-role` | Admin endpoints check login, not role | API role test, and only that: the admin page hides itself in the browser, so the UI test passes while the API is open |
| `partial-transfer` | A refused transfer still takes the sender's money | API balance check and SQL check |
| `expired-jwt` | Expired tokens are accepted | Forged-token test |
| `note-xss` | Transfer notes are rendered as HTML | Browser XSS test |
| `schema-drift` | `GET /api/me` renames `balanceCents` | Contract test |
| `ws-duplicate` | Every notification is sent twice | WebSocket test |

## Bugs this suite found while the app was being built

| Report | Found by | Defect | Fix |
|---|---|---|---|
| [BUG-001](docs/bugs/BUG-001.md) | API boundary test: `GET /api/transactions/99999999999` | Ids beyond PostgreSQL's integer range crashed the query and returned **500** instead of 404 | Ids are parsed and range-checked in one place ([`app/src/ids.ts`](app/src/ids.ts)), with unit tests |
| [BUG-002](docs/bugs/BUG-002.md) | Phone runs (Pixel 7, iPhone 14) | Wide tables made the dashboard and admin pages **scroll sideways**; on the admin page the header covered the Freeze button | Grid items may shrink, so tables scroll inside their card; [`e2e/layout.spec.ts`](tests/e2e/layout.spec.ts) guards it |
| [BUG-003](docs/bugs/BUG-003.md) | Independent TOTP check (otplib) | The demo 2FA secret was **80 bits**, below the 128-bit minimum in RFC 4226 | Replaced with a 160-bit secret; new secrets are 160 bits |
| [BUG-004](docs/bugs/BUG-004.md) | Security test: an 11 kB request body | Bodies over the 10 kB limit returned **500** instead of 413 | Body-parser errors map to 413 / 400 / 415 with the usual JSON error |
| [BUG-005](docs/bugs/BUG-005.md) | Writing the audit-log JSON Schema | Audit entry ids came back as **strings** (PostgreSQL `bigint`) while every other id is a number | The column is `serial` like the others; the contract test guards it |
| [BUG-006](docs/bugs/BUG-006.md) | OWASP ZAP: `GET /api/admin/users?q=%00…` | A null character in any text field returned **500** | PostgreSQL's error for it maps to 422, with a test for every field |
| [BUG-007](docs/bugs/BUG-007.md) | Writing the OpenAPI description | A malformed address such as `/%E0%A4%A` returned **500** | It gets 400, with tests |
| [BUG-008](docs/bugs/BUG-008.md) | Writing the OpenAPI description | A page number past PostgreSQL's `bigint` returned **500** | It gets 422, with a test |
| [BUG-009](docs/bugs/BUG-009.md) | axe (WCAG 2.2 AA) | The audit log scrolls sideways, but **not with the keyboard** | Tables scroll in a focusable area; [`e2e/accessibility.spec.ts`](tests/e2e/accessibility.spec.ts) guards it |
| [BUG-010](docs/bugs/BUG-010.md) | Reviewing the first visual-test screenshots | On desktop the **Amount field stuck out of its card** | Fields fill the space they're given; [`e2e/layout.spec.ts`](tests/e2e/layout.spec.ts) guards it |

## The app under test

Ledger is deliberately small but carries the risks real products have.

| Feature | Rules worth testing |
|---|---|
| Sign up, log in | Password 8–72 characters with a letter and a digit; JWT access tokens (15 min); logout revokes the session server-side |
| Two-factor login | TOTP (RFC 6238), ±30 s clock drift; the password-step token can't be used as an access token |
| Wallet | Money as integer cents; every account starts with 500.00 |
| Transfers | 0.01 ≤ amount ≤ balance; 1,000.00 daily limit; no self-transfer; frozen accounts can't send or receive; `Idempotency-Key` stops double submits |
| History | Own transactions only, 10 per page; someone else's transaction is a 404, identical to a missing one |
| Admin | Search users, freeze / unfreeze, read the audit log |
| Live notifications | The recipient's open dashboards update over a WebSocket; logging out closes that session's socket |
| Audit log | Every transfer and admin action is written in the same database transaction as the change |

Stack: Node.js 22, Express 5, TypeScript, PostgreSQL 16 (raw SQL with explicit transactions and row locks), React 19 +
Vite.

## What the tests cover

- **Test design.** Boundary values around the balance (49,999 / 50,000 / 50,001 cents), the daily limit and password
  length; equivalence classes for invalid input; a decision table for the transfer rules, including which rule wins
  when several are broken.
- **Security and access.** No account discovery through login errors; token revocation; role-based access on every
  admin endpoint; no IDOR on transactions; no password hashes or 2FA secrets in responses. Forged tokens (expired,
  wrong secret, `alg: none`, edited payload, another user's session) are refused; SQL injection and XSS payloads are
  stored and shown as plain text; oversized or malformed bodies get clean 4xx errors with no stack traces.
- **Contracts.** Strict JSON Schemas (draft 2020-12, no extra fields) for every response, so a renamed or retyped field
  fails the build even when the value looks right. Self-tests prove the schemas reject extra, renamed and mistyped fields.
- **Real-time.** Exactly one notification per transfer, only to the recipient, on every open tab; refused handshakes
  without a valid token; logout closes the socket; no repeat on an idempotent replay.
- **Concurrency.** Ten simultaneous transfers against a 500.00 balance: exactly five succeed and the balance ends at
  0.00. Five simultaneous requests with one idempotency key move money once.
- **Data integrity.** After API calls the tests read PostgreSQL directly: balances, transaction rows, audit rows with old
  and new values, rollback of refused transfers, conservation of money, check constraints, bcrypt hashes, revoked
  sessions.
- **Accessibility.** axe checks every screen against WCAG 2.2 AA, including its error and success states.
- **Visual.** Every screen is compared with an approved screenshot per browser. Fixed data keeps the screens identical
  between runs. To accept a deliberate change, delete the old screenshot and push; CI takes a new one and commits it.
- **Load.** 40 users for 80 seconds: each signs up, then keeps checking the balance, sending one cent and reading the
  history. CI fails if any request fails, if a p95 goes over its [budget](load/budgets.json), or if the balances no
  longer add up afterwards.
- **Security scan.** OWASP ZAP crawls the pages in a real browser and attacks every endpoint in the
  [API description](docs/openapi.yaml) as the demo admin. Every alert must be fixed or ignored
  [with a reason](zap/rules-api.tsv), and no request may cause a server error.
- **UI.** Page objects with role and label locators only (no CSS selectors), each test owning its own data so everything
  runs in parallel; checks of layout on phone screens.

## Run it yourself

You need Docker and Node.js 22.

```bash
docker compose up -d --build --wait      # Ledger on http://localhost:8080, PostgreSQL on localhost:5433

cd app && npm ci && npm test             # Jest unit tests
cd ../tests && npm ci && npx playwright install
npx playwright test                      # everything
npx playwright test --project=api        # API + database only
npx playwright test --project=chromium   # UI on one browser
cd ../contract && npm ci && npm test     # contract tests
npx -p newman@6 newman run ../postman/ledger.postman_collection.json -e ../postman/local.postman_environment.json
```

To see a seeded fault, restart the app with it switched on and run its detector tests:

```bash
BUGS=note-xss docker compose up -d --wait app
cd tests && npx playwright test --grep @bug:note-xss
node scripts/fault-seeding.mjs           # from the repository root: every fault, one at a time
```

Demo accounts (test-only credentials), password `Passw0rd!` for all:

| Email | Role | Notes |
|---|---|---|
| `admin@qa-lab.test` | admin | |
| `alice@qa-lab.test` | user | |
| `bob@qa-lab.test` | user | 2FA on; secret `GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ` (the RFC 6238 test key) |

## Repository layout

```
app/        Ledger: Express API (src/), React pages (web/), Jest unit tests next to the code, seeded faults (src/bugs.json)
db/         schema.sql
contract/   Pactum + Ajv contract tests; schemas/ holds the JSON Schemas
tests/      Playwright: api/, db/, realtime/, security/, e2e/; pages/ (page objects); fixtures/; support/
postman/    Postman collection and environment, run by Newman
load/       JMeter plan, budgets and the script that compares them
zap/        ZAP rules (each ignored alert has a reason) and the filter that prepares the API description for the scan
scripts/    fault-seeding.mjs, zap-annotate.mjs, traceability.mjs (builds and checks the traceability matrix)
docs/       requirements, traceability matrix, test strategy, plan and cases, bug reports, Definition of Done, design, openapi.yaml
.github/    CI: unit → contract → Playwright → Newman; fault seeding, ZAP and JMeter alongside → reports on GitHub Pages
```

## Roadmap

1. **Done:** app, unit tests, Playwright API / database / UI suites, CI, live report.
2. **Done:** contract tests (Pactum + JSON Schema), Postman + Newman, WebSocket notifications, security suite, fault
   seeding with a CI job that proves each fault is detected.
3. **Done:** JMeter load test, OWASP ZAP scan, accessibility (axe), visual regression, security headers, every report
   published, nightly run.
4. **Done:** requirements with a traceability matrix enforced in CI, test strategy, test plan, test cases, bug reports
   and Definition of Done.

## License

MIT
