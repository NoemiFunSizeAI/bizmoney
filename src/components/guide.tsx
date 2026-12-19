"use client";

import Link from "next/link";
import { ArrowRightIcon } from "@phosphor-icons/react";

export function Guide({ href }: { href: (params?: Record<string, string>) => string }) {
  return (
    <div className="guide">
      <div className="page-heading">
        <div>
          <h1>How BizMoney works</h1>
          <p>A short tour of every screen. Read it once, then keep it here when you need a reminder.</p>
        </div>
      </div>

      <section className="guide-section">
        <h2>The one idea</h2>
        <p>BizMoney tracks every software subscription your businesses pay for, so nothing renews or converts without you deciding. The big number at the top is your <strong>monthly-equivalent spend</strong>: monthly plans count as billed, annual plans are divided by 12, and one-time purchases are excluded. Paused and cancelled services are excluded too — unless you change a status to include them.</p>
      </section>

      <section className="guide-section">
        <h2>Overview</h2>
        <p>Your landing screen. It shows monthly spend, active service count, anything ending or renewing soon, and a “Did you cancel?” banner when a trial’s cancel-by date has passed unresolved.</p>
        <ul>
          <li><strong>Spend by category</strong> — click a row to filter the grid to that category; click again to clear.</li>
          <li><strong>Service cards</strong> — logo, monthly cost, billing cycle, status badge, category, value rating (Vital / Nice to have / Review it), and next renewal date. Click a card to edit everything about that service.</li>
          <li><strong>Trial rings</strong> — red means 7 days or less, yellow 8–30 days, green beyond. The color tells you how soon you need to decide.</li>
          <li><strong>Filters &amp; search</strong> — narrow by category, status, value rating, or business tag; search matches service names. Cancelled services are hidden until you toggle “Show cancelled”.</li>
        </ul>
        <Link className="guide-link" href={href()}>Open overview <ArrowRightIcon size={15} /></Link>
      </section>

      <section className="guide-section">
        <h2>Renewals &amp; decisions</h2>
        <p>The screen that protects you from surprise charges. The banner at the top totals <strong>money at risk</strong> — everything that will bill in the next 7 days if you do nothing.</p>
        <ul>
          <li><strong>Calendar</strong> — two months at a glance. Blue rings mark trial cancel-by dates, teal rings mark renewals. Click a day to filter the list below.</li>
          <li><strong>Coming up</strong> — every trial cancel-by and renewal in the window (30, 90, or all days). Each row has an inline <strong>decision</strong> dropdown: Keep, Cancel, Downgrade, or Undecided. Your choice saves instantly with today’s date.</li>
          <li><strong>The habit</strong> — when a trial ends, mark it Keep or Cancel before the cancel-by date passes. If you miss it, the dashboard keeps asking “Did you cancel?” until you resolve it.</li>
        </ul>
        <Link className="guide-link" href={href({ renewals: "1" })}>Open renewals <ArrowRightIcon size={15} /></Link>
      </section>

      <section className="guide-section">
        <h2>Reports</h2>
        <p>Generate a clean statement of software costs for expense reimbursement, operating-cost documentation, or client project billing.</p>
        <ul>
          <li>Pick a period (this month, last month, rolling windows, or custom dates) and an optional business tag — set tags on services to isolate one client’s or venture’s costs.</li>
          <li>Group by business tag, category, or leave ungrouped. Paused and cancelled services are excluded by default.</li>
          <li><strong>Download CSV</strong> for spreadsheets, or <strong>Print report</strong> for a clean PDF-ready statement. Reconcile against bank statements before submitting — BizMoney shows what you track, not what was charged.</li>
        </ul>
        <Link className="guide-link" href={href({ reports: "1" })}>Open reports <ArrowRightIcon size={15} /></Link>
      </section>

      <section className="guide-section">
        <h2>Adding &amp; editing services</h2>
        <ul>
          <li>Click <strong>Add service</strong> or any card. Every field is editable: name, website, plan, cost, billing cycle (monthly / annual / one-time), status, category, value rating, business tags, renewal and trial dates, and payment method.</li>
          <li><strong>Payment method is a nickname only</strong> — “Amex business”, “PayPal”. Never enter card or bank numbers; BizMoney doesn’t store them.</li>
          <li>Logos are pulled from the service’s website automatically. If none is found you get a colored letter — upload your own on the detail screen.</li>
          <li>Set <strong>trial end</strong> and BizMoney defaults the cancel-by date to two days earlier. You can change it.</li>
        </ul>
      </section>

      <section className="guide-section">
        <h2>Settings</h2>
        <p>Categories, business tags, and statuses are your own lists — rename, recolor, reorder, or add to them. They drive the filters, card badges, and report groupings.</p>
        <ul>
          <li>A status has a fixed <strong>meaning</strong> (active, trial, paused, cancel pending, cancelled) that controls badge colors and whether it counts toward totals — renaming “Cancelled” to “Churned” keeps it working correctly.</li>
          <li>Uncheck “Include in monthly total” on a status to exclude that whole group from spend.</li>
        </ul>
        <Link className="guide-link" href={href({ settings: "1" })}>Open settings <ArrowRightIcon size={15} /></Link>
      </section>

      <section className="guide-section">
        <h2>Demo workspace</h2>
        <p>You’re looking at sample data — 14 fictional services so you can explore safely. Everything you change stays in this browser only. When you’re ready for your real subscriptions, the database connection goes live and this demo button disappears.</p>
        <p>To start over, use <strong>Reset demo data</strong> at the bottom of Settings.</p>
      </section>
    </div>
  );
}
