# BizMoney

A subscription-tracking dashboard for the software your businesses pay for.
Next.js, TypeScript, Tailwind CSS, Neon Postgres, and Drizzle.
The product strategy is in [STRATEGY.md](STRATEGY.md).

## Screens

- **Overview** — monthly-equivalent spend, active service count, spend by
  category, trial urgency rings, filters, search, and the "Did you cancel?"
  escalation banner for overdue trial cancel-by dates.
- **Renewals** — two-month calendar with service logos, money-at-risk total,
  and an upcoming list with inline Keep / Cancel / Downgrade / Undecided
  decisions.
- **Reports** — accountant-friendly spend statements with CSV export and a
  print stylesheet; group by business tag for client cost documentation.
- **Guide** — in-app tour and reference for every screen.
- **Settings** — editable categories, business tags, and statuses, plus demo
  reset in demo mode.

## Try it without a database

Run `npm run dev` (or `npm run build && npm run start`), then open
**http://localhost:3001/?demo=1**. Demo mode runs entirely in the browser —
no email, password, or database needed. Changes persist in localStorage and
can be reset from Settings → Demo workspace. Demo access is not
authentication; it only displays public test fixtures.

## Connect and run

Requires Node.js 22+ and npm.

```sh
git clone https://github.com/NoemiFunSizeAI/bizmoney.git
cd bizmoney
npm install
npm run dev
```

Then open **http://localhost:3001/?demo=1** — no database or account needed.

To use your own Neon database instead of demo data:

1. Open `.env.local` in the project root (beside `package.json`). If missing, copy
   `.env.example` to `.env.local`.
2. In your existing Neon project's **Connect** dialog, copy the Postgres connection
   string and paste it between the quotes:

   ```env
   DATABASE_URL="postgresql://..."
   ```

   Keep the TLS settings supplied by Neon. A pooled connection is suitable for the
   app. Optionally set `DATABASE_URL_UNPOOLED` to Neon's direct connection string
   for migration commands. Both are server secrets; never use `NEXT_PUBLIC_`.
   `.env.local` is ignored by Git. Do not paste credentials into chat or commit them.
3. Create the tables and add the samples:

   ```sh
   npm run db:migrate
   npm run db:seed
   npm run dev
   ```

BizMoney uses port 3001 so it can run alongside other apps on port 3000.
Without `DATABASE_URL`, visitors see a welcome page — they click
**Enter demo** or open `/?demo=1` to explore the sample data.

Note: database-backed mode currently only loads under `npm run dev`.
A production `npm run build && npm run start` build shows the welcome/demo
flow until admin login is added, so friends should use `npm run dev`.

## What to check

With a fresh seed, the dashboard shows **14 sample services** across all
categories, including trials at several urgency levels, an annual plan, a
cancelled service, and a paused service.

- Canva stores **$120 annually**, displayed as **$10 monthly**.
- Trials ending soon show urgency rings (red ≤ 7 days, yellow ≤ 30 days,
  green beyond); cancel-by dates default to two days before trial end.
- Cancelled and paused services stay visible but are excluded from totals.
- One-time purchases contribute **$0 monthly**.
- Payment method is a nickname only — never store card or bank numbers.

Prices and plans are illustrative. Re-running the seed preserves existing
services and edits and does not duplicate the samples or move their trial dates.

## Database and rules

- `services` stores the full data model, including trial, renewal, decision, value,
  and logo URL fields. There is no stored monthly-cost field.
- `categories`, `statuses`, and `business_tags` are editable database lists.
  `service_business_tags` allows multiple tags per service.
- Use `npm run db:studio` and open the URL it prints to edit lookup rows for now.
  Status `include_in_monthly_total` controls whether a service counts, independently
  of the status name. Paused and Cancelled default to false; all other initial
  statuses default to true.
- Billing cycle, renewal decision, and value rating are enums, as specified in the
  strategy. The three editable lookup lists are not enums.
- `src/lib/billing.ts` is the shared monthly-cost calculation. Decimal arithmetic
  avoids floating-point money errors. Totals are grouped by currency; there is no
  exchange-rate conversion.
- A database trigger defaults a missing trial cancel-by date to trial end minus
  two days, including inserts made through Studio.
- Lookup deletion is restricted while services reference it. Removing a service
  cleans up its tag links.

## Development

```sh
npm run db:generate  # Generate a versioned migration after changing the schema
npm run db:migrate   # Apply committed migrations to the configured database
npm run test         # Money calculations and exclusions
npm run lint
npm run typecheck
npm run build
```

Committed SQL migrations include the trial default trigger. Use migrations rather
than `drizzle-kit push` so that trigger is installed.

Still ahead: admin login, email reminders (Resend + scheduled job), automatic
renewal-date advancement, and Vercel/Neon deployment. Renewal fields are ready
for that logic; this version does not advance dates.
