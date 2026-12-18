# BizMoney foundation

Next.js, TypeScript, Tailwind CSS, Neon Postgres, and Drizzle. The only page is a
database check; the product strategy is in [STRATEGY.md](STRATEGY.md).

## Try it without a database

Run `npm run dev`, open **http://localhost:3001**, and click **Enter demo**.
The demo shows all 12 sample services and the $73 monthly total with no email,
password, or database connection. **Exit demo** returns to the welcome page.
The demo uses the same sample definitions as the database seed and the same cost
calculation and table as the real data page. Demo access is not authentication;
it only displays public test fixtures and never queries your database.

## Connect and run

Requires Node.js 22+ and npm.

1. Run `npm install`.
2. Open `.env.local` in the project root (beside `package.json`). If missing, copy
   `.env.example` to `.env.local`.
3. In your existing Neon project's **Connect** dialog, copy the Postgres connection
   string and paste it between the quotes:

   ```env
   DATABASE_URL="postgresql://..."
   ```

   Keep the TLS settings supplied by Neon. A pooled connection is suitable for the
   app. Optionally set `DATABASE_URL_UNPOOLED` to Neon's direct connection string
   for migration commands. Both are server secrets; never use `NEXT_PUBLIC_`.
   `.env.local` is ignored by Git. Do not paste credentials into chat or commit them.
4. Create the tables and add the samples:

   ```sh
   npm run db:migrate
   npm run db:seed
   npm run dev
   ```

5. Open **http://localhost:3001** and click **Reload data**. Restart the dev server
   after changing `.env.local`.

BizMoney uses port 3001 so it can run alongside MomentumOS on port 3000.

## What to check

With a fresh seed, the page shows **12 services** and **$73.00 USD / month**.

- Canva stores **$120 annually**, displayed as **$10 monthly**.
- Runway and ElevenLabs are free trials ending **5 and 9 days after seeding**.
  Their cancel-by dates default to two days earlier. Future prices are stored
  separately from the current zero cost.
- Cancelled Zapier and paused Notion remain visible with their normalized plan
  costs, but **In total** says no.
- Affinity stores a **$69 one-time purchase** and contributes **$0 monthly**.
- Make is **Cancel pending**, so its $9 still counts until cancellation.
- BizMoney tracks itself at $0. All eight categories and four business tags are
  represented; some services have multiple tags.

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
- Payment method is only an optional nickname. The field rejects more than four
  digits, including digits separated by spaces or punctuation. Never put card or
  bank numbers in notes or any other field.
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

This step only supplies the foundation and local test page. Authentication,
editing screens, reminders, automatic renewal advancement, logo fetching/upload,
and deployment are later work. Renewal fields are ready for that logic; this
version does not advance dates. The test page has no login yet, so keep it local.
