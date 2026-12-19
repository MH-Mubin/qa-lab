-- Ledger schema. Money is stored as integer cents.
CREATE TABLE users (
  id            serial PRIMARY KEY,
  email         text NOT NULL UNIQUE CHECK (email = lower(email)),
  password_hash text NOT NULL,
  role          text NOT NULL DEFAULT 'user' CHECK (role IN ('user', 'admin')),
  balance_cents integer NOT NULL DEFAULT 50000 CHECK (balance_cents >= 0),
  frozen        boolean NOT NULL DEFAULT false,
  totp_secret   text,
  totp_enabled  boolean NOT NULL DEFAULT false,
  created_at    timestamptz NOT NULL DEFAULT now()
);

-- One row per login; logout sets revoked_at so the token stops working before it expires.
CREATE TABLE sessions (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id    integer NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  revoked_at timestamptz
);

CREATE TABLE transactions (
  id              serial PRIMARY KEY,
  from_user_id    integer NOT NULL REFERENCES users (id),
  to_user_id      integer NOT NULL REFERENCES users (id),
  amount_cents    integer NOT NULL CHECK (amount_cents > 0),
  note            text NOT NULL DEFAULT '',
  idempotency_key text,
  created_at      timestamptz NOT NULL DEFAULT now(),
  CHECK (from_user_id <> to_user_id),
  UNIQUE (from_user_id, idempotency_key)
);
CREATE INDEX transactions_from_idx ON transactions (from_user_id, created_at);
CREATE INDEX transactions_to_idx ON transactions (to_user_id);

-- Written in the same database transaction as the change it records.
CREATE TABLE audit_log (
  id         bigserial PRIMARY KEY,
  actor_id   integer NOT NULL REFERENCES users (id),
  action     text NOT NULL,
  entity     text NOT NULL,
  entity_id  integer NOT NULL,
  old_value  jsonb,
  new_value  jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);
