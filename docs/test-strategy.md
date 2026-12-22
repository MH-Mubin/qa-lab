# Test strategy

How Ledger is tested, and why this way. The [test plan](test-plan.md) applies it to this release; the
[requirements](requirements.md) say what must hold; the [traceability matrix](traceability.md) shows which tests prove it.

## 1. Principles

1. **Test where the failure is visible first.** A rule is tested at the lowest layer that can see it break (a decision
   table in Jest, not a browser). The browser tests only what a user does and sees.
2. **Every test traces to a requirement, and every requirement to a test.** CI enforces both
   ([`scripts/traceability.mjs`](../scripts/traceability.mjs)).
3. **A passing suite must be able to fail.** Seeded faults prove that the tests detect each kind of defect.
4. **Check the data, not only the screen.** API results are confirmed in PostgreSQL: balances, rows, constraints.
5. **Nothing is shared between tests.** Each test creates its own users, so tests run in parallel in any order.
6. **Evidence is public.** Every CI run publishes its reports; the README links to them.

## 2. Risk

Each requirement is rated by impact (what a failure costs a user or the business) and likelihood (how easily the code
could get it wrong). The rating decides how hard it is tested: **High** risk needs at least two test layers, or one
layer plus a seeded fault that proves that layer notices; **Medium** needs one automated layer plus a contract or
browser check where users can see it; **Low** needs one. The matrix shows that every High requirement meets this.

| Risk | Impact | Likelihood | Rating | Tested by | Requirements |
|---|---|---|---|---|---|
| Money moves wrongly: overdraft, double spend, half a transfer | High | Medium | High | Unit decision table, API boundary values, concurrency tests, SQL checks, load-test money check | TRF-02, TRF-03, TRF-07, TRF-08 |
| Someone sees or changes another user's data | High | Medium | High | API access tests, contract 403s, browser checks of the Admin link | HIS-02, ADM-01, AUTH-04 |
| Account takeover through sign-in flaws | High | Medium | High | API session tests, RFC 6238 vectors, session rows in SQL, JWT tampering | AUTH-02 to AUTH-05 |
| Injected SQL or script | High | Low | High | SQL and HTML probes on every input, browser XSS test, ZAP active scan | SEC-01, SEC-04 |
| A response changes shape and breaks a client | Medium | Medium | Medium | Strict JSON Schemas on every response | API-01 |
| Bad input crashes the server | Medium | High | Medium | Malformed-input tests, ZAP scan with a server-error check | API-02 |
| A screen is broken on some browser, phone or for keyboard users | Medium | Medium | Medium | Five browser projects, axe, approved screenshots, layout checks | A11Y-01, UI-01 |
| Slow or failing under load | Medium | Low | Medium | JMeter with per-endpoint budgets | PERF-01 |

## 3. Test layers

| Layer | Tool | Owns | Leaves to other layers |
|---|---|---|---|
| Unit | Jest | Transfer and account rules as decision tables and boundaries; TOTP against RFC 6238 vectors; id parsing | Anything needing HTTP or a database |
| Contract | Pactum + Ajv | Status code and strict schema of every endpoint and of the notification message; runs first as a fast gate | Business rules beyond the response shape |
| API | Playwright API | Behaviour through HTTP: boundary values, decision tables, sessions, access control, idempotency, concurrency | Pixels and clicks |
| Database | Playwright + `pg` | What the API left behind: balances, transactions, audit rows, revoked sessions, constraints | Response details |
| Real-time | Playwright + `ws` | Who gets a notification, how often, and with what | Notification rendering (browser layer) |
| Security | Playwright | JWT tampering, injection probes, malformed and oversized requests, security headers | Unknown attack patterns (ZAP) |
| Browser | Playwright, Page Object Model | User journeys on Chromium, Firefox, WebKit, Pixel 7 and iPhone 14; accessibility; approved screenshots; layout | Rule combinations (unit and API) |
| Collection | Postman + Newman | One full journey as a shareable collection with response-time checks | Exhaustive cases |
| Load | JMeter | 40 users transferring money; p95 budgets per endpoint; money conserved afterwards | Functional detail |
| Scan | OWASP ZAP | Baseline scan of the pages, active scan of every endpoint in the [OpenAPI description](openapi.yaml) | Business logic |

## 4. Test design

Cases come from equivalence partitions, boundary values, decision tables and state transitions, plus negative and
concurrency cases from error guessing. [Test cases](test-cases.md) shows each technique with the cases it produced and
the test that automates each one.

## 5. Test data

- Each test signs up its own users through the API with unique emails, so there is no shared state and no clean-up.
- Seed data holds only what cannot be created through the API: one admin and two demo users, with test-only passwords
  and a published demo TOTP secret.
- Screenshot tests replace the API answers with fixed data ([`fixed-data.ts`](../tests/support/fixed-data.ts)), so the
  same screen looks the same on every run.

## 6. Environments

- The app and PostgreSQL run in Docker Compose, the same way locally and in CI.
- Pushes to any branch run the API project plus Chromium on desktop and phone; `main` and the nightly run add
  Firefox, WebKit and iPhone 14.
- Load and scan jobs start their own copy of the stack, so they cannot disturb the functional tests.

## 7. Measuring the tests

- **Fault seeding.** The app can switch on eight seeded faults, each breaking one requirement
  ([table](requirements.md#seeded-faults)). On every push a job switches them on one at a time and fails unless at
  least one of that fault's detector tests (tagged `@bug:<id>`) fails. A baseline run first proves the detectors all
  pass with no fault on, and the app's health check must confirm that the fault is really on.
- **Traceability.** CI fails if a requirement has no test, a test has no requirement, or the matrix is out of date.
- **Flakiness.** CI allows one retry, so a test that passes only on its second try is reported as flaky in the Allure
  report instead of hiding. A flaky test is treated as a defect and fixed, not retried more.

## 8. Non-functional checks

| Check | Pass rule | Where the rule lives |
|---|---|---|
| Load | No failed request; each endpoint's p95 within budget; balances add up afterwards. Budgets sit at about three times the slowest p95 seen on CI machines, so a real slowdown fails but machine noise does not. | [`load/budgets.json`](../load/budgets.json) |
| Security scan | Every alert is fixed or ignored with a written reason; dangerous rules always fail; no scan request may cause a server error | [`zap/rules-api.tsv`](../zap/rules-api.tsv), [`zap/rules-ui.tsv`](../zap/rules-ui.tsv) |
| Accessibility | No axe violation of WCAG 2.2 A or AA, in each screen's error and success states too | [`tests/support/axe.ts`](../tests/support/axe.ts) |
| Look | Each screen within 1 % of its approved screenshot per browser; a person reviews every new screenshot before it is accepted | [`tests/e2e/__screenshots__`](../tests/e2e/__screenshots__) |

## 9. Defects

Every defect gets a failing test first, then the fix; the test stays as a regression test. Each one found is written
up in [bug reports](bugs/README.md).

| Severity | Meaning |
|---|---|
| S1 Critical | Money created or lost, another user's data exposed or changed, or the app unusable |
| S2 Major | A main function fails for some users (a browser, a device, keyboard users) with no workaround, or a security weakness |
| S3 Moderate | Wrong behaviour with a workaround, such as a server error instead of a clear refusal, with no data harm |
| S4 Minor | Cosmetic |

| Priority | Meaning |
|---|---|
| P1 | Fix before anything else merges |
| P2 | Fix within the current phase |
| P3 | Fix when convenient |

## 10. Reporting

Every push to `main`, and a nightly run, publish the [Allure report](https://mh-mubin.github.io/qa-lab/) (with the
Newman results and history), the [JMeter dashboard](https://mh-mubin.github.io/qa-lab/load/), the ZAP reports for the
[pages](https://mh-mubin.github.io/qa-lab/security/zap-ui.html) and the
[API](https://mh-mubin.github.io/qa-lab/security/zap-api.html), the
[API reference](https://mh-mubin.github.io/qa-lab/api/) and the
[fault-seeding results](https://mh-mubin.github.io/qa-lab/fault-seeding.json).

## 11. Not automated

| What | Why |
|---|---|
| Real phones and native apps | Ledger is a web app; Pixel 7 and iPhone 14 are emulated in the browser. Appium is out of scope. |
| Screen readers | axe finds rule violations; how a screen reader announces a page needs a person, and has not been done yet. |
| Real authenticator apps | TOTP is verified against the RFC 6238 vectors and an independent library (otplib). |
| Payment rails, real money | Out of scope: Ledger moves numbers in its own database. |
