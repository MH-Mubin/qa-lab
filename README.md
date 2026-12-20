# QA Lab

End-to-end quality engineering on one small, realistic system: a wallet app called **Ledger**, tested at every layer
from unit rules to SQL rows to five browsers, in CI on every push.

**[Live test report](https://mh-mubin.github.io/qa-lab/)** (Allure, rebuilt by CI on every push to `main`) ·
**[CI runs](https://github.com/MH-Mubin/qa-lab/actions)** · **[Design](docs/design.md)**

| Layer | Tool | Tests |
|---|---|---|
| Unit rules (decision tables, boundaries, RFC 6238 vectors) | Jest | 68 |
| API: auth, transfers, history, admin | Playwright API | 64 |
| Database: balances, rollbacks, constraints, audit rows | Playwright + `pg` | 9 |
| UI end-to-end with Page Object Model | Playwright | 18 × 5 runs |
| Browsers and devices | Chromium, Firefox, WebKit, Pixel 7, iPhone 14 | |

## Bugs this suite found while the app was being built

| Found by | Defect | Fix |
|---|---|---|
| API boundary test: `GET /api/transactions/99999999999` | Ids beyond PostgreSQL's integer range crashed the query and returned **500** instead of 404 | Ids are parsed and range-checked in one place ([`app/src/ids.ts`](app/src/ids.ts)), with unit tests |
| Phone runs (Pixel 7, iPhone 14) | Wide tables made the dashboard and admin pages **scroll sideways**; on the admin page the header covered the Freeze button | Grid items may shrink, so tables scroll inside their card; [`e2e/layout.spec.ts`](tests/e2e/layout.spec.ts) guards it |
| Independent TOTP check (otplib) | The demo 2FA secret was **80 bits**, below the 128-bit minimum in RFC 4226 | Replaced with a 160-bit secret; new secrets are 160 bits |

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
| Audit log | Every transfer and admin action is written in the same database transaction as the change |

Stack: Node.js 22, Express 5, TypeScript, PostgreSQL 16 (raw SQL with explicit transactions and row locks), React 19 +
Vite.

## What the tests cover

- **Test design.** Boundary values around the balance (49,999 / 50,000 / 50,001 cents), the daily limit and password
  length; equivalence classes for invalid input; a decision table for the transfer rules, including which rule wins
  when several are broken.
- **Security and access.** No account discovery through login errors; token revocation; role-based access on every
  admin endpoint; no IDOR on transactions; SQL wildcards treated as text; no password hashes or 2FA secrets in responses.
- **Concurrency.** Ten simultaneous transfers against a 500.00 balance: exactly five succeed and the balance ends at
  0.00. Five simultaneous requests with one idempotency key move money once.
- **Data integrity.** After API calls the tests read PostgreSQL directly: balances, transaction rows, audit rows with old
  and new values, rollback of refused transfers, conservation of money, check constraints, bcrypt hashes, revoked
  sessions.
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
```

Demo accounts (test-only credentials), password `Passw0rd!` for all:

| Email | Role | Notes |
|---|---|---|
| `admin@qa-lab.test` | admin | |
| `alice@qa-lab.test` | user | |
| `bob@qa-lab.test` | user | 2FA on; secret `GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ` (the RFC 6238 test key) |

## Repository layout

```
app/        Ledger: Express API (src/), React pages (web/), Jest unit tests next to the code
db/         schema.sql
tests/      Playwright: api/, db/, e2e/; pages/ (page objects); fixtures/; support/ (API client, SQL helper, test data)
docs/       design
.github/    CI: unit → API + DB + browsers → Allure report on GitHub Pages
```

## Roadmap

1. **Done:** app, unit tests, Playwright API / database / UI suites, CI, live report.
2. Contract tests (Pactum + JSON Schema), Postman + Newman, WebSocket notifications, planted bugs with a CI job that
   proves each one is caught.
3. JMeter load test, OWASP ZAP scan, accessibility (axe) and visual regression.
4. Test plan, strategy, traceability matrix, bug reports and Definition of Done.

## License

MIT
