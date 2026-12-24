# Bug reports

Real defects that the QA Lab suites, tools and reviews found in Ledger while it was being built. Each one got a
failing test first, then the fix; the test stays as a regression test. Severity and priority follow the
[test strategy](../test-strategy.md#9-defects). Numbered in the order of the README's table.

| ID | Title | Severity | Priority | Found by | Fixed in |
|---|---|---|---|---|---|
| [BUG-001](BUG-001.md) | A transaction id beyond the database's range returned 500 | S3 | P2 | API boundary test | [`b5db79e`](https://github.com/MH-Mubin/qa-lab/commit/b5db79e) |
| [BUG-002](BUG-002.md) | On phones, wide tables pushed the pages sideways and the header covered the Freeze button | S2 | P1 | Browser tests on Pixel 7 and iPhone 14 | [`c1b82e6`](https://github.com/MH-Mubin/qa-lab/commit/c1b82e6) |
| [BUG-003](BUG-003.md) | The demo user's 2FA secret was 80 bits, below the RFC 4226 minimum | S3 | P2 | otplib, the independent TOTP library | [`b5db79e`](https://github.com/MH-Mubin/qa-lab/commit/b5db79e) |
| [BUG-004](BUG-004.md) | A request body over 10 kB returned 500 instead of 413 | S3 | P2 | Security test | [`6ab9ea9`](https://github.com/MH-Mubin/qa-lab/commit/6ab9ea9) |
| [BUG-005](BUG-005.md) | Audit log ids came back as strings, unlike every other id | S3 | P2 | Writing the JSON Schema for the contract test | [`d1e7e2b`](https://github.com/MH-Mubin/qa-lab/commit/d1e7e2b) |
| [BUG-006](BUG-006.md) | A null character in any text field returned 500 | S3 | P2 | OWASP ZAP active scan | [`dd06a8a`](https://github.com/MH-Mubin/qa-lab/commit/dd06a8a) |
| [BUG-007](BUG-007.md) | A malformed address returned 500 | S3 | P2 | Writing the OpenAPI description | [`dd06a8a`](https://github.com/MH-Mubin/qa-lab/commit/dd06a8a) |
| [BUG-008](BUG-008.md) | A huge history page number returned 500 | S3 | P2 | Writing the OpenAPI description | [`dd06a8a`](https://github.com/MH-Mubin/qa-lab/commit/dd06a8a) |
| [BUG-009](BUG-009.md) | Wide tables could not be scrolled with the keyboard | S2 | P2 | axe (WCAG 2.2 AA) | [`eb6d9fd`](https://github.com/MH-Mubin/qa-lab/commit/eb6d9fd) |
| [BUG-010](BUG-010.md) | On desktop the Amount field stuck out of its card | S4 | P3 | A person reviewing the first approved screenshots | [`dddbd29`](https://github.com/MH-Mubin/qa-lab/commit/dddbd29) |

Five of the ten were server errors (500) caused by input the code did not expect. To catch more of them, CI also
fails if any request of the [ZAP scan](../../zap/rules-api.tsv) causes a server error.

## Setup used in the steps

Start Ledger and log in as the demo users (test-only accounts listed in the [README](../../README.md)):

```sh
docker compose up -d --build
login() { curl -s localhost:8080/api/auth/login -H 'content-type: application/json' \
  -d "{\"email\":\"$1\",\"password\":\"Passw0rd!\"}" | node -pe 'JSON.parse(require("fs").readFileSync(0)).token'; }
USER=$(login alice@qa-lab.test)
ADMIN=$(login admin@qa-lab.test)
```

To see a bug again, check out the commit before its fix (`git checkout <fix>~1`) and rebuild.
