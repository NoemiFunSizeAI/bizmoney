# BizMoney strategy

## Why BizMoney exists

BizMoney is one dashboard that shows every tool my businesses pay for, what it costs each month, and which ones I actually need. It exists because spending on software is easy to start and easy to forget, and trials quietly turn into charges even when I set reminders.

**Who it's for:** me, as the only user, running Reyes Business Advisory, Lakeshore finance work, Unlocked AI, and my personal brand. It should stay simple enough that a client could use their own copy later.

**What success looks like:**

- I can say my exact monthly software spend in under 10 seconds
- No trial converts to a paid plan without me deciding it should
- Every renewal has a decision recorded before the renewal date
- I can point to my vital tools and cut the rest with confidence

## Build principles

Build for the version I'll want in six months, not only the one I need today. Devin should make choices that leave room for change.

1. **Categories, statuses and business tags are editable lists, not hard-coded.** I'll add new categories as my stack changes.
2. **Store the real billing cycle, calculate the monthly figure.** Annual plans divide by 12 on screen, but the database keeps what I actually pay and when.
3. **Dates drive the alerts.** Trial end, cancel by, and renewal dates power everything. No manual "remind me" flags.
4. **One prompt at a time, test after each.** Devin finishes a step, I click through it, then the next prompt goes in.
5. **Count the cost of the build itself.** Free tiers for hosting and the database until the app proves itself. No paid AI calls inside the app for version 1.
6. **No sensitive payment data.** A card is stored only as a nickname like "Visa ending 4417." Never full card or account numbers.

## Data model

Every screen reads from one main table, Services, plus three small lookup lists I can edit.

| Area | Fields | Notes |
| --- | --- | --- |
| Service | Name, website, plan name, cost, currency, billing cycle (monthly, annual, one-time), start date, payment method nickname, login email, notes | Website is used to pull the logo automatically, with a manual upload as backup |
| Category | LLMs, Creative, Video, Voice, Hosting, Automation, Productivity, Other | Editable list with a color per category |
| Status | Active, Trial, Paused, Cancel pending, Cancelled | Cancelled services stay in history but leave the totals |
| Trial | Has trial (on or off), trial start, trial end, price after trial, cancel by date | Only shows when Has trial is on. Cancel by defaults to 2 days before trial end |
| Renewal | Next renewal date, decision (Keep, Cancel, Downgrade, Undecided), decision note, decided on | Next renewal date rolls forward automatically after each cycle |
| Value | Vital, Nice to have, Review it | Drives the vital vs. non-vital spend split |
| Business tag | Reyes Business Advisory, Lakeshore, Unlocked AI, Personal brand | Editable list. A service can carry more than one tag |

**Monthly cost rule:** monthly plans count as is, annual plans count as cost divided by 12, one-time purchases stay out of the monthly total.

## Screens and trial escalation

Four screens cover version 1, and the trial tracker is the one that has to earn its keep.

**Screens**

- **Dashboard:** monthly total at the top, an alert bar for anything due soon, then a grid of service cards with logo, name, cost, status badge, category, value rating, and next renewal date. Filters for category, status, value, and business tag.
- **Service detail:** every field from the data model, editable, with the trial and renewal sections inside.
- **Renewals:** a calendar and a list of what renews in the next 30 days, each with its decision.
- **Spend:** monthly total, spend by category, vital vs. non-vital, spend by business tag.

**Trial escalation**

A reminder alone has not worked, so BizMoney gets louder as the deadline gets closer:

1. **When the trial is added:** the cancel by date is set and the card shows a Trial badge with days left.
2. **7 days before cancel by:** the trial moves into the dashboard alert bar and counts toward "money at risk."
3. **3 days before:** first email reminder.
4. **1 day before:** second email, and the card turns red.
5. **On and after cancel by:** a "Did you cancel?" prompt stays at the top of the dashboard until I mark the service Cancelled or Keeping. It can't be dismissed any other way.

**Money at risk** = the total I'll be charged in the next 7 days if I do nothing: trials ending plus renewals marked Cancel or Undecided.

## Stack, design and running cost

Same stack as MomentumOS, so nothing new to learn and everything runs on free tiers for now.

| Piece | Choice | Why |
| --- | --- | --- |
| App | Next.js with TypeScript and Tailwind | Same as my other builds |
| Database | Neon (Postgres) with Drizzle | Added through Vercel's Neon integration; tables are created from the schema before any UI |
| Hosting | Vercel | Live URL from the first deploy |
| Login | Single admin login | Only I use it in version 1 |
| Email reminders | Resend, sent by a daily scheduled job | Free tier covers a handful of emails a week |
| Logos | Pulled from each service's website, with manual upload as backup | No API keys to manage |
| Code | GitHub repo named bizmoney | Same account as MomentumOS |

**Design direction:** calm and clear, like a good banking app. Light background, one accent color, category colors as small tags only. Big, readable numbers for money. Avoid neon, purple and pink gradients, and the generic AI app look.

**Running cost:** $0 a month while I'm the only user. BizMoney should track itself as a service so its own cost shows up if that changes.

## Later: what version 1 leaves room for

None of these are in the build yet. The data model above is shaped so each one can be added without starting over.

- **Usage notes:** a quick "used this month?" check on each service to spot tools I pay for but don't open
- **Per-client API funds:** track the separate API projects I fund for each client, with a budget and a balance
- **Receipt import:** forward a billing email and BizMoney fills in the service and amount
- **Client copies:** a version of BizMoney I can set up for clients as part of the website plus operations tier
- **Price change alerts:** flag when a renewal amount is higher than last cycle
