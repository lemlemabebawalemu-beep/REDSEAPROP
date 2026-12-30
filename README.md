# REDSEA PROPERTY web app

## Requirements

- Node.js 22.5 or newer
- PostgreSQL 13 or newer

## Configure PostgreSQL

Copy `.env.example` to `.env` and set `DATABASE_URL` to your PostgreSQL connection URL.
The server loads `.env` automatically.

For hosted PostgreSQL, set `DATABASE_SSL=true` when TLS is required. Localhost connections
always use SSL disabled. The connection URL's `sslmode=require` option is also supported.
Do not commit credentials.

For a dedicated local database, connect to the existing PostgreSQL server as the `postgres`
role and run:

```sql
CREATE DATABASE redsea_property_db;
```

Create the same dedicated database on the hosted PostgreSQL service, then set Render's
`DATABASE_URL` to that database. Do not point this app at a shared `defaultdb`. The application
requires the database name `redsea_property_db`; it creates or updates tables there at startup,
but does not create the database itself. The `.env` file is ignored by Git.

## Root administrator login

Set `ROOT_ADMIN_LOGIN` and `ROOT_ADMIN_PASSWORD` in Render's Environment tab. The `/root`
portal is login-only and compares credentials against these environment variables; it does not
support web-based root setup. Root credentials are not stored in PostgreSQL. Existing staff
password columns in `root_users` are removed during startup migration, and staff password login
is disabled. The root-only OTP test tab sends a separate short-lived test code to a phone you
control and verifies the received code without displaying it or changing account verification
settings.

The optional website **Test mode** authentication style does not send SMS or Telegram. Before
enabling it, set `OTP_TEST_PHONE_ALLOWLIST` in Render to dedicated Ethiopian test numbers,
comma-separated (for example `+2519XXXXXXXX,09XXXXXXXX`). Only those allowlisted phones can
request OTPs in Test mode, and their codes appear in the root OTP test tab. Do not include
customer phone numbers.

## Property detail view credits

Verified listing payments and optional Payment-page top-ups grant reusable view credits to
the customer's account, calculated from the configured single-view fee. Opening a listing
consumes one credit unless that listing is already unlocked within its configured access
window. Balances and auditable deposit/consumption entries are stored in PostgreSQL; server
startup migrates any remaining per-listing credits into the account-wide pool.
Root listing controls support timed sessions in minutes or hours, configurable hour and
week windows, and one-time views that close when the customer leaves. Paid-view thresholds
and daily free-view limits are enforced against account usage.

## Wallet withdrawals

Customer and approved-provider withdrawal requests use `POST /api/withdrawals` with a unique
`Idempotency-Key` header. Funds are moved from the selected wallet balance into `locked_balance`
in the same PostgreSQL transaction as the withdrawal and its audit event. Payout failures remain
in `ERROR` with the reserved balance locked until an administrator retries or rejects the request.
Rejecting requires a review note and refunds the selected wallet balance.

Payout automation is off by default. To opt in, configure a trusted HTTPS adapter and set
`WITHDRAWAL_AUTO_PAYOUT_ENABLED=true` plus `WITHDRAWAL_AUTO_PAYOUT_THRESHOLD_ETB` to the maximum
amount eligible for automatic processing. The adapter receives a JSON POST containing
`withdrawalId`, the stable `idempotencyKey`, `method`, `destinationAccount`, `accountHolderName`,
`amount` (net ETB), and `currency`. It must return HTTP success with
`{"success":true,"payoutReference":"..."}` to finalize payment. All other responses and timeouts
become `ERROR`; they never trigger an automatic refund.
`WITHDRAWAL_PAYOUT_ADAPTER_TOKEN` optionally supplies a bearer token.

`WITHDRAWAL_FEE_ETB` configures the flat fee (default `0`). `WITHDRAWAL_METHOD_RULES` can override
method account validation as JSON, for example:

```json
{"telebirr":{"minLength":10,"maxLength":13,"accountPattern":"^(?:09|07)\\d{8}$|^\\+251[79]\\d{8}$"}}
```

The root portal's Withdrawal review tab accepts, rejects, or retries requests and displays provider
responses and the audit trail. Admin staff need the existing `deposits` permission.

## Run

```powershell
npm install
npm run build
npm start
```

Use `npm start` for a configured database or `npm run start:local` to build then start.
The server creates the PostgreSQL tables on startup and listens on port 4174 by default.

## One-time SQLite migration

The migration script is destructive to the destination database and requires explicit confirmation.
Create the PostgreSQL schema first by starting the server once, then stop it. Ensure the SQLite
source is the database you intend to migrate.

```powershell
$env:DATABASE_URL='postgresql://USER:PASSWORD@HOST:5432/DATABASE'
$env:SQLITE_DATABASE_PATH='C:\absolute\path\to\source.sqlite'
npm run migrate:sqlite
```

The script runs in a transaction, preserves source IDs, replaces destination application data,
and resets PostgreSQL sequences. It does not create credentials or secrets.

## Remaining SQLite files

- `data/digitalasbeza.sqlite` is retained only as the existing source database for a one-time
  import. It is ignored by Git and is not read by the application server.
- `scripts/migrate-sqlite-to-postgres.mjs` is the only application-area file that imports
  Node's built-in SQLite reader. It is migration-only and can be removed after the import.

## Manual steps

- Provision PostgreSQL and create a database/user.
- Set `DATABASE_URL` and, for hosted TLS, `DATABASE_SSL=true`.
- Set `ROOT_ADMIN_LOGIN` and `ROOT_ADMIN_PASSWORD` in the Render environment.
- Back up the SQLite database before migration.
- Run the migration once, then start the server.
- Set `AI_SETTINGS_ENCRYPTION_KEY` before saving assistant API keys.
- Remove the retained SQLite source file after confirming the PostgreSQL migration.

## Automated payment verification listener

In Root Portal → Payment configuration and review, save the listener API key, HMAC secret,
Verify.et API key, and Verify.et webhook secret in the Automated Payment Verification panel.
Credentials are encrypted with `AI_SETTINGS_ENCRYPTION_KEY`; use an HTTPS `PUBLIC_APP_URL`
to enable verification and register the displayed Verify.et webhook URL.

The Android listener posts JSON to `/api/payments/verify` with `x-api-key`,
`x-payment-timestamp` (Unix seconds or milliseconds), and `x-payment-signature`. The signature
is the lowercase HMAC-SHA256 hex digest of `timestamp + "." +` the exact raw request body.
Payloads use `transaction_id`, integer `amount_cents`, and `currency: "ETB"`; optional fields
are `provider`, `payer_phone`, `raw_message`, and `request_id`. The server credits only a unique
reference matching one pending manual wallet deposit with an exact amount. Invalid, ambiguous,
mismatched, or duplicate evidence stays pending for manual review.
