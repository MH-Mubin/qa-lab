# Definition of Done

A change to Ledger or its tests is done when every item below holds. Most are enforced by CI
([`ci.yml`](../.github/workflows/ci.yml)); the rest are checked in review. Work happens on a branch, and the branch
reaches `main` only when its CI run is green on every job.

## Requirements and design

| # | Item | Enforced by |
|---|---|---|
| 1 | New or changed behaviour is written as a testable requirement in [requirements.md](requirements.md) | Review |
| 2 | Every requirement has a test, every Playwright test names its requirement, and the [matrix](traceability.md) is current | CI step "Traceability matrix is complete and current" |
| 3 | Each rule is tested at the lowest layer that can see it break; browser tests cover only what a user does and sees ([strategy](test-strategy.md#3-test-layers)) | Review |
| 4 | Test names in [test cases](test-cases.md) and [bug reports](bugs/README.md) still exist | CI step "Traceability matrix is complete and current" |

## Tests pass

| # | Item | Enforced by |
|---|---|---|
| 5 | The app and tests typecheck; unit tests pass | CI job "Typecheck + unit tests (Jest)" |
| 6 | Every response matches its JSON Schema | CI job "Contract, API, database, browser and Postman tests", contract step |
| 7 | API, database, real-time and security suites pass | Same job, Playwright step |
| 8 | Browser tests pass: Chromium on desktop and phone for every branch; all five browsers and phones on `main` | Same job, Playwright step |
| 9 | The Postman journey passes in Newman | Same job, Newman step |
| 10 | Every seeded fault is still detected, and the detectors pass with no fault on | CI job "Fault seeding (every seeded fault must be detected)" |
| 11 | No test is flaky: none needed its retry in the Allure report | Review of the report |

## Non-functional checks pass

| # | Item | Enforced by |
|---|---|---|
| 12 | ZAP finds no alert that is not fixed or ignored with a written reason, and no scan request causes a server error | CI jobs "OWASP ZAP (ui)" and "OWASP ZAP (api)" |
| 13 | Under load no request fails, every endpoint is within its p95 budget, and the balances add up | CI job "JMeter load test (40 users)" |
| 14 | Every screen meets WCAG 2.2 AA, in its error and success states too | Playwright step (`@a11y` tests) |
| 15 | Every screen matches its approved screenshot | Playwright step (`@visual` tests) |
| 16 | A person has looked at every new or changed screenshot before accepting it ([why](bugs/BUG-010.md#lesson)) | Review: CI commits new screenshots, the author checks each one |

## Documented and published

| # | Item | Enforced by |
|---|---|---|
| 17 | Any defect found is fixed with a failing test first, written up in [bugs/](bugs/README.md) and added to the README's table | Review |
| 18 | The README, [design](design.md) and [OpenAPI description](openapi.yaml) match the change | Review; the OpenAPI description is also used by the ZAP API scan |
| 19 | No secrets, real personal data or employer material in the change | Review |
| 20 | On `main`, the reports are rebuilt and published | CI jobs "Build the reports site" and "Publish the reports" |
