# Test plan

| | |
|---|---|
| Plan | QA-LAB-TP-01, version 1.0, 2026-12-22 |
| System under test | Ledger, the wallet app in this repository, at the commit each CI run reports |
| Based on | [Requirements](requirements.md), [test strategy](test-strategy.md), [design](design.md) |

## 1. Scope

**In scope:** every requirement in [requirements.md](requirements.md): accounts and sign-in, transfers, history,
live notifications, administration and audit, API contracts and error handling, security, performance,
accessibility and look.

**Out of scope:** real money and payment rails, native mobile apps (phones are emulated in the browser), a public
deployment of the app (the published reports are the public evidence), and anything from employer projects.

## 2. Test items

| Item | Technology | How it is reached |
|---|---|---|
| Ledger API | Node.js 22, Express 5, TypeScript | HTTP on `http://localhost:8080/api`, described in [openapi.yaml](openapi.yaml) |
| Web pages | React 19, built with Vite and served by the API | Browsers at `http://localhost:8080` |
| Live notifications | WebSockets (`ws`) | `ws://localhost:8080/ws` with an access token |
| Database | PostgreSQL 16 | SQL from the database tests; [`db/schema.sql`](../db/schema.sql) |

## 3. What is tested, and how

| Area | Requirements | Main techniques | Main layers |
|---|---|---|---|
| Accounts and sign-in | AUTH-01 to AUTH-05 | Equivalence partitions, boundary values, state transitions, token tampering | Unit, contract, API, DB, browser |
| Transfers | TRF-01 to TRF-08 | Boundary values, decision table, concurrency, data checks | Unit, contract, API, DB, browser, load |
| History and notifications | HIS-01, HIS-02, RT-01 | Boundary values, access control, delivery counting | Contract, API, real-time, browser |
| Administration and audit | ADM-01, ADM-02, AUD-01 | Role matrix, state transitions, data checks | Contract, API, DB, browser |
| API quality and security | API-01, API-02, SEC-01 to SEC-04 | Schema validation, negative and malformed input, injection probes, scanning | Contract, API, browser, ZAP |
| Performance, accessibility and look | PERF-01, A11Y-01, UI-01 | Load with budgets, WCAG 2.2 AA rules, screenshot comparison | JMeter, browser |

The cases each technique produced are in [test cases](test-cases.md); which tests cover each requirement is in the
[traceability matrix](traceability.md).

## 4. Environment and tools

| Purpose | Tool and version |
|---|---|
| Stack | Docker Compose: `node:22-alpine` app, `postgres:16-alpine` |
| Unit | Jest 30 |
| Contract | Pactum 3, Ajv 8 (JSON Schema draft 2020-12) |
| API, database, real-time, security, browser | Playwright 1.66 with `pg` and `ws`; Page Object Model |
| Browsers and devices | Chromium, Firefox and WebKit on desktop; Pixel 7 and iPhone 14 emulation |
| Accessibility | axe-core via `@axe-core/playwright` 4.14, WCAG 2.2 A and AA rules |
| Collection | Postman collection run by Newman 6.2.3 |
| Load | Apache JMeter 5.6.3, download checked against its SHA-512 |
| Security scan | OWASP ZAP (`zaproxy:stable` image): baseline scan of the pages, API scan from the OpenAPI description |
| CI and reports | GitHub Actions; Allure report, JMeter dashboard and ZAP reports on GitHub Pages |

## 5. Entry criteria

A run starts testing only when:

- the code typechecks and the unit tests pass (the first CI job);
- the stack starts and `GET /api/health` answers 200 with no seeded fault switched on;
- every change that adds behaviour adds or updates its requirement in [requirements.md](requirements.md).

## 6. Exit criteria

The release (a push to `main`) is accepted when:

- every CI job is green: unit, contract, API, database, real-time, security, browsers on all five projects, Newman,
  fault seeding, both ZAP scans, load;
- the traceability check passes: every requirement has a test and every test has a requirement;
- all eight seeded faults are detected;
- every endpoint is within its load budget, no request failed, and the balances add up;
- every ZAP alert is fixed or ignored with a written reason, and no scan request caused a server error;
- axe reports no WCAG 2.2 AA violation and every screen matches its approved screenshot;
- no open defect of severity S1 or S2 ([definitions](test-strategy.md#9-defects)).

## 7. Suspension and resumption

| Suspend when | Resume when |
|---|---|
| The stack does not start or its health check fails | It starts cleanly; the cause is fixed, not retried around |
| The fault-seeding baseline fails (a detector fails with no fault on) | The detector or the app is fixed and the baseline passes |
| A test is reported flaky | The cause is found and fixed; the retry is not relied on |

## 8. Deliverables

| Deliverable | Where |
|---|---|
| Requirements and traceability matrix | [requirements.md](requirements.md), [traceability.md](traceability.md) |
| Test strategy, this plan, test cases, Definition of Done | [test-strategy.md](test-strategy.md), this file, [test-cases.md](test-cases.md), [definition-of-done.md](definition-of-done.md) |
| Automated suites | [`app/src`](../app/src) (unit), [`contract/`](../contract), [`tests/`](../tests), [`postman/`](../postman), [`load/`](../load), [`zap/`](../zap) |
| Test reports | [Allure](https://mh-mubin.github.io/qa-lab/), [JMeter](https://mh-mubin.github.io/qa-lab/load/), ZAP for [pages](https://mh-mubin.github.io/qa-lab/security/zap-ui.html) and [API](https://mh-mubin.github.io/qa-lab/security/zap-api.html), [fault seeding](https://mh-mubin.github.io/qa-lab/fault-seeding.json) |
| Bug reports | [bugs/](bugs/README.md) |

## 9. Risks to the testing itself

| Risk | Contingency |
|---|---|
| The development machine is too small to run Docker, browsers and tools at once | Heavy suites run only in GitHub Actions; locally only typechecks, unit tests and single browser tests |
| CI machines vary in speed, so timings jitter | Load budgets sit at about three times the slowest p95 seen; functional tests wait for states, never for fixed times |
| Screens change between runs | Screenshot tests use fixed data; new screenshots are reviewed by a person before they are accepted |
| One person writes both the app and the tests, so blind spots are shared | Independent checks from tools that know nothing about the code: otplib for TOTP, OWASP ZAP, axe, and seeded faults |

## 10. Schedule

Each phase was shippable on its own, and CI was green on `main` at the end of each.

| Phase | Finished | Content |
|---|---|---|
| 1 | 2026-12-20 | App, database, Docker; Jest; Playwright API, database and browser suites; CI; Allure on Pages |
| 2 | 2026-12-20 | Contract tests, Newman, live notifications, security suite, fault seeding |
| 3 | 2026-12-21 | Security headers, OWASP ZAP, JMeter, axe, visual regression, every report published, nightly run |
| 4 | 2026-12-22 | Requirements, traceability enforced in CI, this plan, strategy, test cases, bug reports, Definition of Done |

## 11. Roles

| Role | Who |
|---|---|
| Test lead, test design, automation, app development | Mahmud Hasan Mubin |
| Independent checks | otplib (TOTP), OWASP ZAP (security), axe-core (accessibility), seeded faults (test effectiveness) |
