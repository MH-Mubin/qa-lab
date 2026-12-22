# Test cases

The cases each test design technique produced, with the requirement they check and the test that automates them.
Test names in `code` are checked by CI: if a test is renamed or removed, the
[traceability check](../scripts/traceability.mjs) fails until this page is updated. Every refusal uses the
[standard error shape](requirements.md#api-quality-and-security) and moves no money.

## 1. Equivalence partitions

One representative of each class of input, valid and invalid.

**Password** (AUTH-01). Unit: [`account-rules.test.ts`](../app/src/rules/account-rules.test.ts).

| ID | Class | Example | Expected | Automated by |
|---|---|---|---|---|
| TC-AUTH-01 | Valid: a letter and a digit, 8–72 long | `Passw0rd` | Accepted | Unit |
| TC-AUTH-02 | Invalid: no digit | `Password` | 422, "must contain a digit" | `api/auth.spec.ts: refuses a password with no digit` |
| TC-AUTH-03 | Invalid: no letter | `12345678` | 422, "must contain a letter" | `api/auth.spec.ts: refuses a password with no letter` |
| TC-AUTH-04 | Invalid: not a string | the number 12345678 | Refused | Unit |

**Email** (AUTH-01).

| ID | Class | Example | Expected | Automated by |
|---|---|---|---|---|
| TC-AUTH-05 | Valid and new | A new email in capitals | 201, stored in lower case | `api/auth.spec.ts: creates an account and stores the email in lower case` |
| TC-AUTH-06 | Valid but registered, in another letter case | `ALICE@…` when `alice@…` exists | 409 | `api/auth.spec.ts: refuses an email that is already registered, whatever its letter case` |
| TC-AUTH-07 | Invalid: no `@` | `not-an-email` | 422 | `api/auth.spec.ts: refuses the email "not-an-email"` |
| TC-AUTH-08 | Invalid: no dot in the domain | `a@b` | 422 | `api/auth.spec.ts: refuses the email "a@b"` |
| TC-AUTH-09 | Invalid: a space inside | `spaces in@example.test` | 422 | `api/auth.spec.ts: refuses the email "spaces in@example.test"` |
| TC-AUTH-10 | Invalid: empty | `""` | 422 | `api/auth.spec.ts: refuses the email ""` |

## 2. Boundary values

The values on each side of every limit. Every account starts with 500.00.

**Amount against the balance** (TRF-02). Unit: [`transfer-rules.test.ts`](../app/src/rules/transfer-rules.test.ts)
also checks 499.99.

| ID | Amount | Expected | Automated by |
|---|---|---|---|
| TC-TRF-01 | 0.00 | 422 `VALIDATION` | `api/transfers.spec.ts: refuses an amount that is zero, and moves no money` |
| TC-TRF-02 | 0.01, the smallest | 201 | `api/transfers.spec.ts: accepts 1 cent, the smallest amount` |
| TC-TRF-03 | 500.00, the whole balance | 201, balance 0.00 | `api/transfers.spec.ts: accepts exactly the whole balance, leaving 0.00` |
| TC-TRF-04 | 500.01 | 422 `INSUFFICIENT_FUNDS` | `api/transfers.spec.ts: refuses 1 cent more than the balance` |
| TC-TRF-05 | −0.01 | 422 `VALIDATION` | `api/transfers.spec.ts: refuses an amount that is negative, and moves no money` |
| TC-TRF-06 | 1.5 cents | 422 `VALIDATION` | `api/transfers.spec.ts: refuses an amount that is fractional cents, and moves no money` |
| TC-TRF-07 | More than the balance, in the browser | Error shown, balance unchanged | `e2e/transfer.spec.ts: refuses a transfer above the balance and leaves it unchanged` |

**Daily limit of 1,000.00 sent** (TRF-03). Unit: 399.99, 400.00 and 400.01 after 600.00 already sent.

| ID | Case | Expected | Automated by |
|---|---|---|---|
| TC-TRF-08 | Send exactly 1,000.00, then 0.01 more the same day | 201, then 422 `DAILY_LIMIT` | `api/transfers.spec.ts: accepts exactly the limit, then refuses 1 more cent the same day` |
| TC-TRF-09 | One transfer of 1,000.01, with a balance that covers it | 422 `DAILY_LIMIT` | `api/transfers.spec.ts: refuses a single transfer 1 cent over the limit even when the balance covers it` |
| TC-TRF-10 | Having received 1,000.00 today and sent nothing, send 1,000.00 | 201: money received does not count | `api/transfers.spec.ts: counts only money sent, not money received` |

**Other limits.**

| ID | Requirement | Case | Expected | Automated by |
|---|---|---|---|---|
| TC-AUTH-11 | AUTH-01 | Password of 7 characters | 422 | `api/auth.spec.ts: refuses a password with 7 characters` |
| TC-AUTH-12 | AUTH-01 | Passwords of 8 and of 72 characters | 201 | `api/auth.spec.ts: accepts passwords exactly 8 and 72 characters long` |
| TC-AUTH-13 | AUTH-01 | Password of 73 characters | 422 | `api/auth.spec.ts: refuses a password with 73 characters` |
| TC-TRF-11 | TRF-06 | Note of 140 characters, then 141 | 201, then 422 | `api/transfers.spec.ts: accepts a 140-character note and refuses 141` |
| TC-HIS-01 | HIS-01 | Twelve transfers, then pages 1, 2 and 3 | 10 newest first, then 2, then none | `api/history.spec.ts: history is paged 10 at a time` |
| TC-HIS-02 | HIS-01 | `page=0` | 422 | `api/history.spec.ts: refuses page=0` |
| TC-HIS-03 | HIS-01 | `page=-1` | 422 | `api/history.spec.ts: refuses page=-1` |
| TC-HIS-04 | HIS-01 | `page=1.5` | 422 | `api/history.spec.ts: refuses page=1.5` |
| TC-HIS-05 | HIS-01 | `page=99999999999999999999`, past PostgreSQL's largest integer | 422, not a server error | `api/history.spec.ts: refuses page=99999999999999999999` |
| TC-AUTH-14 | AUTH-05 | TOTP code from 30 seconds ago, then from 60 seconds ago | Accepted, then refused | `api/auth.spec.ts: accepts the previous 30-second code (clock drift) but not one from 60 seconds ago` |

## 3. Decision table: transfer rules

The API checks the rules in a fixed order and reports the first one broken, so the table also fixes their precedence
(TRF-02 to TRF-05). Every row is a unit test in [`transfer-rules.test.ts`](../app/src/rules/transfer-rules.test.ts);
the API tests confirm the status code each rule produces.

| Rule, in order | Amount valid | Recipient exists | Not yourself | Neither frozen | Within balance | Within daily limit | Result |
|---|---|---|---|---|---|---|---|
| R1 | No | – | – | – | – | – | 422 `VALIDATION` |
| R2 | Yes | No | – | – | – | – | 404 `RECIPIENT_NOT_FOUND` |
| R3 | Yes | Yes | No | – | – | – | 422 `SELF_TRANSFER` |
| R4 | Yes | Yes | Yes | No | – | – | 422 `ACCOUNT_FROZEN` |
| R5 | Yes | Yes | Yes | Yes | No | – | 422 `INSUFFICIENT_FUNDS` |
| R6 | Yes | Yes | Yes | Yes | Yes | No | 422 `DAILY_LIMIT` |
| R7 | Yes | Yes | Yes | Yes | Yes | Yes | 201, money moved |

| ID | Row | Automated by |
|---|---|---|
| TC-TRF-12 | R2 | `api/transfers.spec.ts: refuses an unknown recipient with 404` |
| TC-TRF-13 | R3 | `api/transfers.spec.ts: refuses sending money to yourself` |
| TC-TRF-14 | R4, sender frozen | `api/transfers.spec.ts: refuses when the sender is frozen` |
| TC-TRF-15 | R4, recipient frozen | `api/transfers.spec.ts: refuses when the recipient is frozen` |
| TC-TRF-16 | R7, recipient typed in another letter case with spaces around it | `api/transfers.spec.ts: finds the recipient whatever the letter case and surrounding spaces` |
| TC-TRF-17 | R4 before R5: a frozen sender asking for more than the balance gets `ACCOUNT_FROZEN` | Unit |
| TC-TRF-18 | R5 before R6: too much for both the balance and the limit gets `INSUFFICIENT_FUNDS` | Unit |

## 4. State transitions

**Session** (AUTH-02 to AUTH-05).

```
Logged out ──password──────────▶ Logged in ──log out──▶ Revoked
     │                               ▲    └─15 minutes─▶ Expired
     └──password, 2FA on──▶ Challenge ──right code──┘
```

| ID | From | Event | To / expected | Automated by |
|---|---|---|---|---|
| TC-SES-01 | Logged out | Correct password, 2FA off | Logged in: the token works | `api/auth.spec.ts: returns a working access token for valid credentials` |
| TC-SES-02 | Logged out | Correct password, 2FA on | Challenge: only the right code gives a token | `api/auth.spec.ts: login asks for a code, and only the right code returns a token` |
| TC-SES-03 | Challenge | Use the challenge as an access token | 401: not logged in | `api/auth.spec.ts: the password-step challenge cannot be used as an access token` |
| TC-SES-04 | Logged in | Log out | Revoked at once: 401, before the token expires | `api/auth.spec.ts: logging out revokes the token immediately, before it expires` |
| TC-SES-05 | Logged in twice | Log out one session | The other still works | `api/auth.spec.ts: logging out one session leaves the other sessions working` |
| TC-SES-06 | Logged in, live connection open | Log out | That connection closes with code 4401 | `realtime/notifications.spec.ts: logging out closes that session's connection with code 4401 and leaves other sessions connected` |
| TC-SES-07 | Logged in | 15 minutes pass | Expired: 401 | `security/jwt.spec.ts: an expired token is refused` |
| TC-SES-08 | 2FA off | Enable with a wrong code, then the right one | 401 and still off, then on | `api/auth.spec.ts: is switched on only after a valid code proves the authenticator is set up` |

**Account** (TRF-05, ADM-02, AUD-01).

```
Active ──admin freezes──▶ Frozen ──admin unfreezes──▶ Active
```

| ID | Case | Expected | Automated by |
|---|---|---|---|
| TC-ACC-01 | Freeze, try to send, unfreeze, send again | Refused while frozen, accepted after | `api/admin.spec.ts: freezing blocks transfers and unfreezing restores them` |
| TC-ACC-02 | Freeze, then unfreeze | One audit row each, with the admin, the old value and the new value | `api/admin.spec.ts: each freeze and unfreeze is recorded in the audit log` |
| TC-ACC-03 | Freeze an admin | Refused | `api/admin.spec.ts: admin accounts cannot be frozen` |
| TC-ACC-04 | A frozen user opens the dashboard | Told the account is frozen | `e2e/admin.spec.ts: a frozen user sees that their account is frozen` |

## 5. Negative cases and error guessing

Inputs that have broken similar systems before.

| ID | Requirement | Case | Expected | Automated by |
|---|---|---|---|---|
| TC-NEG-01 | HIS-02 | Read someone else's transaction by its id | The same 404 as a missing id | `api/history.spec.ts: anyone else gets the same 404 as for an id that does not exist (no IDOR, no id probing)` |
| TC-NEG-02 | HIS-02 | Transaction id past PostgreSQL's integer range | 404, not a server error | `api/history.spec.ts: an invalid id "99999999999" is a 404, not a server error` |
| TC-NEG-03 | ADM-01 | A regular user calls every admin endpoint | 403 | `api/admin.spec.ts: a regular user gets 403 on every admin endpoint` |
| TC-NEG-04 | AUTH-04 | Token with `"alg": "none"` and no signature | 401 | `security/jwt.spec.ts: an unsigned token ("alg": "none") is refused` |
| TC-NEG-05 | AUTH-04 | Token with the user id changed and the original signature kept | 401 | `security/jwt.spec.ts: changing the user id inside a token breaks its signature` |
| TC-NEG-06 | AUTH-02 | Wrong password, then an unknown email | Identical answers | `api/auth.spec.ts: answers a wrong password and an unknown email identically, so accounts cannot be discovered` |
| TC-NEG-07 | SEC-01 | `' OR '1'='1' --` as the login email | A wrong email, not SQL | `security/injection.spec.ts: login treats "' OR '1'='1' --" as a wrong email, not as SQL` |
| TC-NEG-08 | SEC-01 | `<img src=x onerror=…>` in a note, viewed by the recipient | Shown as text; the script never runs | `e2e/xss.spec.ts: a note containing HTML is shown as plain text and its script never runs` |
| TC-NEG-09 | ADM-02 | `%` and `_` in the admin search | Matched literally, not as wildcards | `api/admin.spec.ts: treats % and _ as plain text, not SQL wildcards` |
| TC-NEG-10 | API-02 | Body of 11 kB | 413 | `security/injection.spec.ts: a body over the 10 kB limit gets 413, not a server error` |
| TC-NEG-11 | API-02 | Malformed JSON | 400, no stack trace | `security/injection.spec.ts: malformed JSON gets 400 without leaking a stack trace` |
| TC-NEG-12 | API-02 | A null character in each text field | 422 | `security/injection.spec.ts: a null character in any text field is refused, and moves no money` |
| TC-NEG-13 | API-02 | Broken percent-encoding in the address | 400 | `security/injection.spec.ts: the malformed address /api/transactions/%E0%A4%A gets 400, not a server error` |
| TC-NEG-14 | TRF-02 | Letters typed as the amount, in the browser | A clear message; nothing sent | `e2e/transfer.spec.ts: shows a clear message for an amount that is not a valid number` |

## 6. Concurrency

| ID | Requirement | Case | Expected | Automated by |
|---|---|---|---|---|
| TC-CON-01 | TRF-07 | Repeat a transfer with the same `Idempotency-Key` | 200 with the original; money moved once | `api/transfers.spec.ts: repeating a request with the same Idempotency-Key returns the original and moves money once` |
| TC-CON-02 | TRF-07 | Five simultaneous requests with one key | Money moved once | `api/transfers.spec.ts: five simultaneous requests with the same key move money once` |
| TC-CON-03 | TRF-07 | Ten simultaneous transfers that together exceed the balance | The balance never goes below zero | `api/transfers.spec.ts: ten simultaneous transfers can never overdraw the account` |
| TC-CON-04 | RT-01 | Replay a transfer with the same key | No second notification | `realtime/notifications.spec.ts: replaying a transfer with the same idempotency key does not notify again` |
| TC-CON-05 | TRF-08 | Five simultaneous transfers among three users | Their total is unchanged | `db/ledger.spec.ts: money is neither created nor lost across many transfers` |
| TC-CON-06 | PERF-01, TRF-08 | 40 users for 80 seconds | No failed request; balances add up afterwards | [JMeter plan](../load/ledger.jmx) and the CI money check |
