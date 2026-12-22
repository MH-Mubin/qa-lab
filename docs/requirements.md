# Requirements

What Ledger must do, written so each line can be tested. Ids are referenced by the tests (Playwright `@<ID>` tags and
`Covers:` lines), and the [traceability matrix](traceability.md) is generated from them. Derived from the
[design](design.md); the risk ratings and what they change are explained in the [test strategy](test-strategy.md#2-risk).

## Accounts and sign-in

| ID | Requirement | Risk |
|---|---|---|
| AUTH-01 | Sign up needs a valid, unused email (letter case ignored) and a password of 8–72 characters with at least one letter and one digit. | Medium |
| AUTH-02 | Log in returns an access token; a wrong password and an unknown email get the same answer; everything except sign up and log in needs a valid token. | High |
| AUTH-03 | Logging out revokes that session on the server at once and closes its live connection; the user's other sessions keep working. | High |
| AUTH-04 | Access tokens are signed JWTs that expire after 15 minutes; expired, re-signed, unsigned or altered tokens are refused. | High |
| AUTH-05 | Two-factor login (TOTP, RFC 6238) is optional; it turns on only after a valid code, then login needs a code from the current 30-second window or the one either side of it. | High |

## Transfers

| ID | Requirement | Risk |
|---|---|---|
| TRF-01 | A user can send money to another user by email; both balances change together and the transfer shows for both. | High |
| TRF-02 | The amount is a whole number of cents from 0.01 up to the sender's balance (every account starts with 500.00); anything else is refused and moves no money. | High |
| TRF-03 | A user can send at most 1,000.00 per day; money received does not count. | High |
| TRF-04 | The recipient must exist (404 otherwise) and cannot be the sender; their email matches whatever its letter case or surrounding spaces. | Medium |
| TRF-05 | A frozen account can neither send nor receive money, and its owner is told it is frozen. | High |
| TRF-06 | An optional note of up to 140 characters is stored exactly as typed and shown as plain text. | Medium |
| TRF-07 | Repeating a transfer with the same `Idempotency-Key` returns the original and moves money once; simultaneous transfers cannot overdraw an account. | High |
| TRF-08 | A transfer either completes fully (both balances, the transaction and its audit row) or leaves no trace; money is never created or lost, and database constraints back this up. | High |

## History and notifications

| ID | Requirement | Risk |
|---|---|---|
| HIS-01 | History shows only the user's own transfers, sent and received, newest first, 10 per page; a page number that is not a positive whole number is refused. | Medium |
| HIS-02 | A transaction can be read by its sender and recipient only; anyone else, and any invalid id, gets the same 404. | High |
| RT-01 | When money arrives, each open session of the recipient gets one WebSocket notification with the transaction and new balance; nobody else is notified, refused transfers and replays notify no one, and connecting needs a valid token. | Medium |

## Administration

| ID | Requirement | Risk |
|---|---|---|
| ADM-01 | Only admins can use the admin API and page: other users get 403, visitors without a login 401, and regular users see no Admin link. | High |
| ADM-02 | Admins can search users by part of their email and freeze or unfreeze any non-admin account; requests are validated. | Medium |
| AUD-01 | Every transfer and admin action writes an audit row (actor, action, old value, new value, time) in the same database transaction. | High |

## API quality and security

| ID | Requirement | Risk |
|---|---|---|
| API-01 | Every API response and the notification message match the published JSON Schemas, with no missing or extra fields. | Medium |
| API-02 | Errors share one JSON shape (`code`, `message`); malformed JSON gets 400, bodies over 10 kB 413, unknown routes a JSON 404, and no input causes a server error. | Medium |
| SEC-01 | Input is always treated as data: SQL in any field is plain text, and HTML in a note is shown as text and never runs. | High |
| SEC-02 | Pages send a strict Content Security Policy and the other browser protections, API responses are never cached, and responses do not name the server framework. | Medium |
| SEC-03 | Passwords are stored only as bcrypt hashes; password hashes and 2FA secrets never appear in user listings. | High |
| SEC-04 | OWASP ZAP finds no alert on the pages or the API unless it is fixed or ignored with a written reason, and no scan request causes a server error. | Medium |

## Performance, accessibility and look

| ID | Requirement | Risk |
|---|---|---|
| PERF-01 | With 40 users for 80 seconds no request fails, each endpoint's p95 stays within its [budget](../load/budgets.json), and the balances still add up afterwards. | Medium |
| A11Y-01 | Every screen, including its error and success states, meets WCAG 2.2 AA, and everything works with a keyboard. | Medium |
| UI-01 | Every screen matches its approved screenshot on each browser and phone, and nothing is wider than the screen or its card. | Low |

## Seeded faults

Each [seeded fault](../README.md#fault-seeding-proof-the-tests-detect-defects) breaks one requirement on purpose; the
fault-seeding job proves that a test for that requirement fails when it is switched on.

| Fault | Breaks |
|---|---|
| `limit-off-by-one` | TRF-03 |
| `idor-transaction` | HIS-02 |
| `admin-no-role` | ADM-01 |
| `partial-transfer` | TRF-08 |
| `expired-jwt` | AUTH-04 |
| `note-xss` | SEC-01 |
| `schema-drift` | API-01 |
| `ws-duplicate` | RT-01 |
