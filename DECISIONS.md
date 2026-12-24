# DECISIONS.md — the BizMoney time capsule

This file is the project's memory. Commit logs record *what* changed;
this file records **why** — in plain language, dated, quoting the
request that caused it. When you come back wondering "why is it like
this?", start here.

**How to use it:**

- Every entry is dated and names the request that prompted it.
- **Protected** entries are explicit user requests — do not remove or
  "clean up" the feature without asking first.
- New decisions get appended at the bottom with the date and the user's
  own words as the source.

---

## Protected requests (never undo casually)

- **No card or bank numbers, ever.** Payment method is a nickname field
  only; the schema rejects anything with more than 4 digits.
- **Calm design.** No neon, purple/pink gradients, or generic "AI app"
  look. Light canvas, deep teal accent, Manrope. See `DESIGN.md`.
- **Reports say "Period total", never "estimate"** — an accountant
  can't reimburse an estimate. Default grouping is **No grouping**.
- **Every field on a service is editable**; add/delete lives on the
  detail screen. Categories, business tags, and statuses are editable
  lists stored in the database, never hard-coded.
- **Cancelled services hide by default** behind a toggle.
- **The "Did you cancel?" banner cannot be dismissed** — it only clears
  when the trial is resolved. That persistence is the point.
- **Reset demo lives in Settings**, not the header.
- **Trial urgency rings**: red ≤ 7 days, yellow 8–30, green beyond.
- **Mobile must work** — no horizontal overflow at 390px.

---

## 2026-12-18 — Foundation

**Asked for:** Next.js + TypeScript + Tailwind, Neon Postgres via
Drizzle, tables from STRATEGY.md's data model, editable lookup lists in
the database, one shared monthly-cost function (monthly as-is, annual
÷ 12, one-time excluded), 12 sample services covering every edge case,
and a simple test page. "No card or bank numbers anywhere."

**Built:** full schema with `services`, `categories`, `statuses`,
`business_tags`, `service_business_tags`; zod schemas; the
`applyMutation` pipeline; `$73.00/month` sample total.

**Learned later:** demo mode needed to be self-contained — an early bug
let demo edits mix with server seed data on reload. Fixed by making
demo snapshots deterministic in `localStorage`.

## 2026-12-18 — Port 3001 & demo sign-in

**Asked for:** "let me sign in without a link" → then "use a demo sign
in, I just want to see what you made."

**Why:** MomentumOS already owned port 3000, so BizMoney moved to 3001.
There is no auth yet by design — the **Enter demo** button exists so the
app is explorable without a database or account.

## 2026-12-18 — Dashboard, service detail, settings

**Asked for:** the main dashboard (big monthly total, active count,
card grid with logo/cost/cycle/status/category/value/renewal, auto
logos with letter fallback, colored status badges, four filters,
search, cancelled hidden by default), a fully-editable detail screen
with add/delete, and a settings area for renaming/reordering/adding
categories and business tags. "Calm and clear. Avoid neon, purple and
pink gradients, and the generic AI app look."

**Built:** `dashboard.tsx`, `service-editor.tsx`, `settings.tsx`,
`service-logo.tsx`, and the design-token system in `globals.css`.

## 2026-12-19 — Spend by category

**Asked for:** "a dashboard view that shows me totals by category."

**Built:** panel between the alerts and the card grid, sorted by spend,
click-to-filter rows, same inclusion rules as the headline total.

## 2026-12-19 — On-trial box evolution

**Asked, in order:**
1. "Give the On Trial box the logos of what is expiring and the date in
   red within that box."
2. "When I click on the item… take me to the details."
3. "Reshape so it's more evenly distributed and give the expiring card
   more room and make the logos bigger."
4. "The logos should be vertical along the right side of the card."
5. "Allow the trial box to expand… borrow space… make the key numbers
   bigger."
6. "The numbers are back to being misaligned and very small… this is a
   dashboard… need visibility."

**Built:** `.trial-list` — vertical logo rows (36px) with urgency-colored
dates, each linking to the service. Overview grid columns went through
three rebalance passes; key numbers ended at 64px total / 54px counts,
all top-aligned on one baseline. **Lesson recorded:** dashboard numbers
must share a baseline and never shrink below readable sizes.

## 2026-12-19 — Urgency rings + two extra trials

**Asked for:** "create 2 more [trials]… one for 3 months out and one for
2 months out… I want an indicator that surrounds that trial by a green,
yellow or red bubble… a good visual indicator that time is running out."

**Built:** Descript and Gamma sample trials; `trialRing()` urgency
helper; colored ring + matching date color on each trial row. The
samples exist *because* the indicator needed all three states to demo.

## 2026-12-19 — Reports

**Asked for:** "a report to submit for expense reimbursement or business
operating costs… accountant and tax accountant friendly… also allow me
to use it for billing client projects. I wouldn't send the invoice
directly, I would just include it in my cost documentation."

**Built:** `reports.tsx` — period picker, monthly-equivalent + period
totals per currency, grouping by business tag (client projects) /
category / none, CSV export, print stylesheet for PDF.

**Corrections the user insisted on:**
- "I don't like calling things an estimate when it's a subtotal or a
  total… an accountant might look at that and say I can't reimburse on
  an estimate." → all copy now says **"Period total"**.
- "Make the default selection for grouping the no grouping option." →
  default is **No grouping**.

## 2026-12-19 — Renewals screen & escalation

**Asked for:** "Yes" to building the Renewals screen plus money-at-risk
and the "Did you cancel?" prompt from the strategy gaps list.

**Built:** `renewals.tsx` + `decisions.ts` — two-month calendar, "money
at risk in the next 7 days" banner (also appended to the dashboard
alert bar), coming-up list with inline Keep/Cancel/Downgrade/Undecided
decisions that save instantly, and the non-dismissible "Did you cancel?"
banner for overdue cancel-bys.

## 2026-12-19 — Calendar readability saga

**Asked, in order:**
1. "That calendar is incredibly hard to read. Is this compliant with
   visibility standards?"
2. "I want to see the logos for the services on the calendar."
3. (Design pass request — "world class GUI designer" sensibility applied
   within the calm design system.)
4. "Make the month and year header bigger."
5. "Give me some white space or something to help me see this as 2
   separate months."

**Built:** count dots → service-logo chips with trial/renewal ring
colors → real adjacent-month days, 66px cells, filled-disc today marker,
month headers with item-count pills → each month in its own panel.
**Lesson:** a calendar earns readability through structure (full weeks,
clear today, separated months), not tiny colored dots.

## 2026-12-19 — Guide & reset relocation (for sharing)

**Asked for:** "Get rid of the reset demo button and move it to the
settings area. Create a reference area so the user can learn to use
BizMoney… add user training information." Context: "I am going to share
this as a resource for everyone who attended the meeting."

**Built:** `guide.tsx` — seven-section training/reference page with
cross-links into each screen; "Demo workspace" reset panel at the
bottom of Settings; nav grew to five items (icons hide on mobile to
fit).

## 2026-12-19 — Repo packed for the group

**Asked for:** "pack up this repo and get it ready for my friends to
use… I expect people to clone the repo and then use it themselves."

**Done:** pushed to `github.com/NoemiFunSizeAI/bizmoney` (private —
collaborator invites are the user's step), README rewritten with a
clone-and-run quickstart, HANDOVER.md added for an incoming junior
developer (security audit, code audit, performance), tag
`v1.0-original` marks the shared snapshot.

**Also:** "Can you make sure I show up as the creator?" — verified all
commits are authored by the user's git identity; the Devin trailer is
attribution only.

---

## How future entries should look

```
## YYYY-MM-DD — Short title
**Asked for:** "the user's words, quoted or near-quoted"
**Why:** one line of reasoning
**Built:** what changed and where
**Protected:** (if applicable) what must not be undone
```
