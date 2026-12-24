# BizMoney — Engineering Handover

**Audience:** the engineer taking over day-to-day work — security review,
code audit, performance passes, and feature work.
**Snapshot:** tag `v1.0-original` is the version shared with the group.
Everything below describes that state.

---

## 1. What this is

BizMoney is a subscription-tracking dashboard: it answers "what do my
businesses pay for monthly, what renews soon, and what needs a decision
before it bills?" It is deliberately small — roughly 1,800 lines of
application code — which makes it a good first audit target.

- **Stack:** Next.js 16 (App Router, server components + a few client
  components), TypeScript, Tailwind CSS, Drizzle ORM, Neon Postgres,
  Zod for validation, Phosphor icons.
- **Product context:** read `STRATEGY.md` (why it exists, build
  principles, data model) and `DESIGN.md` / `PRODUCT.md` (visual rules).
  `README.md` has run instructions; the in-app **Guide** screen is the
  user-facing tour.

## 2. Run it

```sh
npm install
npm run dev            # http://localhost:3001
```

| URL | What you get |
|---|---|
| `/` | Welcome page (or the app if `DATABASE_URL` is set in dev) |
| `/?demo=1` | Full app on sample data — no DB needed |
| `&renewals=1` `&reports=1` `&guide=1` `&settings=1` | Other screens |
| `&service=<id>` / `service=new` | Service editor |

Demo mode persists to `localStorage` (`bizmoney-demo-v1`); reset it in
Settings → Demo workspace. Node 22+ required.

**Verify before committing:**

```sh
npm run typecheck && npm run lint && npm run build
npm run test           # billing math unit tests
```

Then restart the server and click through `?demo=1`. Playwright is in
`node_modules` if you want scripted checks.

## 3. Architecture map

```
src/app/page.tsx        Route shell. ?demo=1 → demo snapshot; DATABASE_URL
                        (dev only) → DB snapshot; otherwise welcome page.
src/app/actions.ts      saveChange() — the ONLY server write path.
src/app/layout.tsx      HTML shell.
src/components/         All UI. bizmoney-app.tsx is the shell (nav, view
                        switching via query params, notice/error banners).
src/lib/model.ts        Zod schemas + Snapshot/Mutation types +
                        applyMutation() — the single validation/transform
                        pipeline shared by demo and database modes.
src/lib/billing.ts      monthlyCost() / monthlyTotals() — Decimal math.
src/lib/decisions.ts    Due-soon / money-at-risk / upcoming-decisions logic.
src/lib/sample-data.ts  14 sample services + demo snapshot lifecycle.
src/db/schema.ts        Drizzle tables (services, categories, statuses,
                        business_tags, service_business_tags).
src/db/snapshot.ts      loadSnapshot() — reads all tables into a Snapshot.
src/db/client.ts        postgres-js client (server-only, pooled max 3).
drizzle/                Versioned SQL migrations — use `npm run db:migrate`,
                        never `drizzle-kit push` (a trigger lives in SQL).
```

### The mutation pipeline (most important concept)

Every write — demo or database — is a `Mutation` validated by
`mutationSchema`, then run through `applyMutation()`, which enforces
referential integrity (category/status/tag IDs must exist, unique names
per list, valid reorder sets). `saveChange` in `actions.ts` re-validates,
applies the mutation to the current snapshot for a dry-run check, then
writes inside a transaction and returns the fresh snapshot.

**If you add a mutation type, add it in three places:** `mutationSchema`
in `model.ts`, `applyMutation`, and the transaction body in `actions.ts`.

### Money rules

- Costs are stored as **strings** (e.g. `"12.99"`) and computed with
  `decimal.js` — never convert to `number` for math.
- Monthly equivalent: monthly = cost; annual = cost ÷ 12; one-time = 0.
- Totals are grouped **per currency** — there is no FX conversion.
- Whether a service counts is driven by its status row's
  `includeInMonthlyTotal` flag, not its name.

### Status `kind` vs name

Each status has a fixed `kind` (`active`, `trial`, `paused`,
`cancel_pending`, `cancelled`) that controls badge color and default
total inclusion. Users can rename/recolor/reorder statuses freely —
never key behavior off the display name.

## 4. Security audit — starting points

Things already handled deliberately (verify, don't assume):

- **`saveChange` is gated** to `NODE_ENV === "development" && !VERCEL`.
  This is a stopgap: there is **no authentication at all**. Treat
  "add admin auth" as the #1 blocker before any real deployment.
- All DB writes are parameterized through Drizzle; inputs are Zod-validated
  before touching the database; the reorder path takes a table lock and
  verifies the ID set.
- `paymentMethodNickname` rejects anything with more than 4 digits —
  payment data is nickname-only by design. Probe edge cases (unicode
  digits, separators) if auditing.
- `logoUrl` accepts only `data:image/(png|jpeg|webp)` ≤ ~250 KB or
  `http(s)` URLs — no SVG, so no scripted-image XSS via that field.
  `website` is restricted to http/https.
- `DATABASE_URL` lives only in `.env.local` (gitignored) and is imported
  via `server-only` in `db/client.ts`.
- Server action errors return generic messages — check that no internals
  leak through `error` strings.

Things worth a closer look:

- **`ServiceLogo` fetches third-party favicons** (`<img src>` to each
  service's domain) directly from the visitor's browser. No server proxy —
  deliberate — but it means viewing the app leaks requests to arbitrary
  domains entered in `website`. Check privacy implications and whether a
  allowlist/placeholder strategy is wanted.
- **Demo data in localStorage** — fine for fixtures, but if real data ever
  touches client storage, that's a finding.
- **No CSP / security headers** configured — worth adding for deploy.
- `loginEmail` is stored per service — PII; confirm it's actually needed.
- The `notes` field is free text up to 10k chars — rendered as text, but
  verify no `dangerouslySetInnerHTML` exists anywhere (there shouldn't be).

## 5. Performance notes

The app is small-data by design; the whole `Snapshot` loads per page.
Current posture is fine at expected scale (tens of services). If it
grows:

- `loadSnapshot()` fetches all tables each request — fine now; consider
  caching or pagination only if service counts get large.
- Every card/calendar cell renders a favicon `<img>` — already `lazy`,
  but dozens of third-party requests per page. A sprite/proxy or fewer
  live lookups may matter on slow connections.
- `postgres()` client is a dev-global singleton with `max: 3`,
  `prepare: false` (Neon pooler compatibility) — correct for serverless;
  don't raise `max` casually.
- Client components memoize derived data with `useMemo`; calendar marks
  are computed once per snapshot. Watch for re-computation if lists grow.
- Date helpers use UTC-noon anchoring (`T12:00:00Z`) to avoid timezone
  edge cases — preserve that pattern in new date code.

## 6. Conventions to follow

- **`DECISIONS.md` is the time capsule.** It logs every user-facing
  decision with the date and the user's own words. Read it before
  changing anything user-visible — several features exist because they
  were explicitly requested (see "Protected requests" at the top).
  Append a dated entry for each new decision.

- Design tokens live in `:root` in `globals.css` (canvas `#f5f7f6`,
  accent teal, Manrope). No gradients, no neon, calm banking-app feel —
  see `DESIGN.md`.
- Money is string-in/string-out; format only at render time via
  `formatMoney`.
- Dates are `YYYY-MM-DD` strings or null; use `offsetDate` /
  `displayDate` / `shortDate` — don't hand-roll date math.
- Status meaning ≠ status name (see §3).
- Payment method = nickname only. Never add fields for card/bank numbers.
- Match existing patterns: zod schemas in `model.ts`, mutations through
  `applyMutation`, UI copy uses typographic quotes (lint enforces it).

## 7. Known gaps / roadmap

- `DATABASE_URL` not connected — all real usage is demo/localStorage.
- **No auth** — `saveChange` refuses to run outside dev for this reason.
- No email reminders (needs Resend + scheduled job).
- `nextRenewalDate` doesn't auto-advance after billing.
- No deployment yet (Vercel + Neon planned).

## 8. Glossary

- **Snapshot** — the full app state: services + the three lookup lists.
- **Mutation** — a validated write operation (save/delete/reorder).
- **Monthly-equivalent** — what a service costs per month (annual ÷ 12,
  one-time excluded).
- **Cancel-by** — deadline to cancel a trial before it bills; defaults to
  trial end − 2 days.
- **Money at risk** — total that will charge in the next 7 days if no
  decision is made.
- **Status kind** — fixed behavior category behind an editable status name.
