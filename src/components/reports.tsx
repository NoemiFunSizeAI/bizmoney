"use client";

import { useMemo, useState } from "react";
import Decimal from "decimal.js";
import { PrinterIcon, FileCsvIcon } from "@phosphor-icons/react";
import { formatMoney, monthlyCost } from "@/lib/billing";
import { displayDate, offsetDate, type Snapshot } from "@/lib/model";

const DAY_MS = 86400000;
const DAYS_PER_MONTH = 30.4375;

type PeriodKey = "this-month" | "last-month" | "last-3-months" | "last-12-months" | "custom";
type GroupBy = "businessTags" | "category" | "none";

function iso(date: Date) { return date.toISOString().slice(0, 10); }

function periodFor(key: PeriodKey, customStart: string, customEnd: string) {
  const now = new Date();
  const y = now.getUTCFullYear(), m = now.getUTCMonth();
  if (key === "this-month") return { start: iso(new Date(Date.UTC(y, m, 1))), end: iso(new Date(Date.UTC(y, m + 1, 0))) };
  if (key === "last-month") return { start: iso(new Date(Date.UTC(y, m - 1, 1))), end: iso(new Date(Date.UTC(y, m, 0))) };
  if (key === "last-3-months") return { start: offsetDate(iso(now), -89), end: iso(now) };
  if (key === "last-12-months") return { start: offsetDate(iso(now), -364), end: iso(now) };
  return { start: customStart || iso(now), end: customEnd || iso(now) };
}

const PERIOD_LABELS: Record<PeriodKey, string> = {
  "this-month": "This month", "last-month": "Last month",
  "last-3-months": "Last 3 months", "last-12-months": "Last 12 months", "custom": "Custom range",
};

export function Reports({ data }: { data: Snapshot }) {
  const [period, setPeriod] = useState<PeriodKey>("last-month");
  const [customStart, setCustomStart] = useState("");
  const [customEnd, setCustomEnd] = useState("");
  const [tag, setTag] = useState("");
  const [category, setCategory] = useState("");
  const [includeExcluded, setIncludeExcluded] = useState(false);
  const [groupBy, setGroupBy] = useState<GroupBy>("none");

  const statuses = useMemo(() => new Map(data.statuses.map((s) => [s.id, s])), [data.statuses]);
  const categories = useMemo(() => new Map(data.categories.map((c) => [c.id, c])), [data.categories]);
  const tags = useMemo(() => new Map(data.businessTags.map((t) => [t.id, t])), [data.businessTags]);
  const ordered = <T extends { sortOrder: number }>(items: T[]) => [...items].sort((a, b) => a.sortOrder - b.sortOrder);

  const range = periodFor(period, customStart, customEnd);
  const rangeInvalid = range.start > range.end;
  const days = rangeInvalid ? 0 : Math.round((Date.parse(`${range.end}T00:00:00Z`) - Date.parse(`${range.start}T00:00:00Z`)) / DAY_MS) + 1;
  const months = useMemo(() => new Decimal(days).dividedBy(DAYS_PER_MONTH), [days]);

  const rows = useMemo(() => data.services
    .filter((s) => {
      const status = statuses.get(s.statusId);
      if (!includeExcluded && !status?.includeInMonthlyTotal) return false;
      if (tag && !s.businessTagIds.includes(tag)) return false;
      if (category && s.categoryId !== category) return false;
      return true;
    })
    .map((service) => {
      const monthly = monthlyCost(service.cost, service.billingCycle);
      return { service, monthly, periodCost: monthly.mul(months) };
    })
    .sort((a, b) => a.service.name.localeCompare(b.service.name)),
    [data.services, statuses, tag, category, includeExcluded, months]);

  type Row = (typeof rows)[number];
  type Bucket = { label: string; color?: string; rows: Row[]; monthly: Record<string, Decimal>; period: Record<string, Decimal> };

  const groups = useMemo(() => {
    const result = new Map<string, Bucket>();
    const bucketFor = (key: string, label: string, color?: string) => {
      if (!result.has(key)) result.set(key, { label, color, rows: [], monthly: {}, period: {} });
      return result.get(key)!;
    };
    const accumulate = (bucket: Bucket, row: Row) => {
      bucket.rows.push(row);
      bucket.monthly[row.service.currency] = (bucket.monthly[row.service.currency] ?? new Decimal(0)).plus(row.monthly);
      bucket.period[row.service.currency] = (bucket.period[row.service.currency] ?? new Decimal(0)).plus(row.periodCost);
    };
    for (const row of rows) {
      if (groupBy === "none") accumulate(bucketFor("all", "All services"), row);
      else if (groupBy === "category") {
        const c = categories.get(row.service.categoryId);
        accumulate(bucketFor(row.service.categoryId, c?.name ?? "Uncategorized", c?.color), row);
      } else {
        const ids = row.service.businessTagIds.length ? row.service.businessTagIds : ["untagged"];
        for (const id of ids) accumulate(bucketFor(id, tags.get(id)?.name ?? "No business tag"), row);
      }
    }
    const size = (bucket: Bucket) => Object.values(bucket.period).reduce((sum, v) => sum.plus(v), new Decimal(0));
    return [...result.values()].sort((a, b) => size(b).comparedTo(size(a)) || a.label.localeCompare(b.label));
  }, [rows, groupBy, categories, tags]);

  const grand = useMemo(() => {
    const monthly: Record<string, Decimal> = {}, period: Record<string, Decimal> = {};
    for (const row of rows) {
      monthly[row.service.currency] = (monthly[row.service.currency] ?? new Decimal(0)).plus(row.monthly);
      period[row.service.currency] = (period[row.service.currency] ?? new Decimal(0)).plus(row.periodCost);
    }
    return { monthly, period };
  }, [rows]);

  function moneyByCurrency(totals: Record<string, Decimal>) {
    const entries = Object.entries(totals);
    return entries.length ? entries.map(([currency, amount]) => formatMoney(amount.toDecimalPlaces(2), currency)).join(" + ") : "—";
  }

  function exportCsv() {
    const headers = ["Service", "Category", "Business tags", "Plan", "Billing cycle", "Cost", "Currency", "Monthly equivalent", "Period total", "Status", "Next renewal"];
    const escape = (value: string) => `"${value.replace(/"/g, '""')}"`;
    const lines = [headers.map(escape).join(",")];
    const moneyCell = (totals: Record<string, Decimal>) =>
      Object.entries(totals).map(([currency, amount]) => `${amount.toDecimalPlaces(2).toString()} ${currency}`).join(" + ") || "0";
    for (const group of groups) {
      lines.push([escape(`— ${group.label}`), "", "", "", "", "", "", "", "", "", ""].join(","));
      for (const { service: s, monthly, periodCost } of group.rows) {
        lines.push([
          s.name, categories.get(s.categoryId)?.name ?? "",
          s.businessTagIds.map((id) => tags.get(id)?.name ?? "").join("; "),
          s.planName ?? "", s.billingCycle, s.cost, s.currency,
          monthly.toDecimalPlaces(2).toString(), periodCost.toDecimalPlaces(2).toString(),
          statuses.get(s.statusId)?.name ?? "", s.nextRenewalDate ?? "",
        ].map(escape).join(","));
      }
      lines.push([escape(`Subtotal ${group.label}`), "", "", "", "", "", "",
        moneyCell(group.monthly), moneyCell(group.period), "", ""].join(","));
    }
    lines.push([escape("Total"), "", "", "", "", "", "",
      moneyCell(grand.monthly), moneyCell(grand.period), "", ""].join(","));
    const blob = new Blob(["\uFEFF" + lines.join("\r\n")], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `bizmoney-report-${range.start}-to-${range.end}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  }

  const periodLabel = `${displayDate(range.start)} – ${displayDate(range.end)}`;

  return (
    <>
      <div className="page-heading">
        <div><h1>Expense & cost reports</h1><p>A clean statement of your software spend for reimbursement, taxes, or client project costing.</p></div>
        <div className="report-actions no-print">
          <button className="button secondary" onClick={exportCsv} disabled={!rows.length}><FileCsvIcon size={17} />Download CSV</button>
          <button className="button primary" onClick={() => window.print()} disabled={!rows.length}><PrinterIcon size={17} />Print report</button>
        </div>
      </div>

      <section className="report-sheet" aria-label="Report">
        <div className="report-meta">
          <div><span className="field-label">Report period</span><strong>{periodLabel}</strong></div>
          <div><span className="field-label">Generated</span><strong>{displayDate(iso(new Date()))}</strong></div>
          <div><span className="field-label">Scope</span><strong>{tag ? tags.get(tag)?.name : category ? categories.get(category)?.name : "All services"}</strong></div>
        </div>

        <div className="report-controls no-print">
          <label className="field"><span>Period</span>
            <select value={period} onChange={(e) => setPeriod(e.target.value as PeriodKey)}>
              {(Object.keys(PERIOD_LABELS) as PeriodKey[]).map((key) => <option key={key} value={key}>{PERIOD_LABELS[key]}</option>)}
            </select>
          </label>
          {period === "custom" && <>
            <label className="field"><span>From</span><input type="date" value={customStart} onChange={(e) => setCustomStart(e.target.value)} /></label>
            <label className="field"><span>To</span><input type="date" value={customEnd} onChange={(e) => setCustomEnd(e.target.value)} /></label>
          </>}
          <label className="field"><span>Business / project</span>
            <select value={tag} onChange={(e) => setTag(e.target.value)}>
              <option value="">All businesses</option>
              {ordered(data.businessTags).map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
            </select>
          </label>
          <label className="field"><span>Category</span>
            <select value={category} onChange={(e) => setCategory(e.target.value)}>
              <option value="">All categories</option>
              {ordered(data.categories).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </label>
          <label className="field"><span>Group by</span>
            <select value={groupBy} onChange={(e) => setGroupBy(e.target.value as GroupBy)}>
              <option value="businessTags">Business tag</option>
              <option value="category">Category</option>
              <option value="none">No grouping</option>
            </select>
          </label>
          <label className="check-label report-check"><input type="checkbox" checked={includeExcluded} onChange={(e) => setIncludeExcluded(e.target.checked)} />Include paused &amp; cancelled</label>
        </div>
        {rangeInvalid && <p className="field-error" role="alert">The start date must be on or before the end date.</p>}

        <div className="report-totals">
          <div className="report-total"><span className="field-label">Monthly equivalent</span><strong>{moneyByCurrency(grand.monthly)}</strong></div>
          <div className="report-total"><span className="field-label">Period total</span><strong>{moneyByCurrency(grand.period)}</strong></div>
          <div className="report-total"><span className="field-label">Services</span><strong>{rows.length}</strong></div>
        </div>
        <p className="report-note">Recurring costs totaled across {days} {days === 1 ? "day" : "days"}. Annual plans are spread monthly; one-time purchases are excluded from recurring totals. Reconcile against card or bank statements before submitting.</p>

        {groups.length ? groups.map((group) => (
          <div className="report-group" key={group.label}>
            <div className="report-group-heading">
              <h2>{group.color && <i style={{ background: group.color }} />}{group.label}</h2>
              <span>{group.rows.length} {group.rows.length === 1 ? "service" : "services"} · {moneyByCurrency(group.period)}</span>
            </div>
            <div className="report-table-wrap">
            <table className="report-table">
              <thead><tr><th>Service</th><th>Plan</th><th>Billing</th><th className="num">Billed cost</th><th className="num">Monthly equiv.</th><th className="num">Period total</th><th>Status</th><th>Renewal</th></tr></thead>
              <tbody>
                {group.rows.map(({ service: s, monthly, periodCost }) => {
                  const status = statuses.get(s.statusId);
                  return (
                    <tr key={`${group.label}-${s.id}`} className={status?.includeInMonthlyTotal === false ? "excluded" : ""}>
                      <td><strong>{s.name}</strong><small>{s.businessTagIds.map((id) => tags.get(id)?.name).filter(Boolean).join(" · ")}</small></td>
                      <td>{s.planName ?? "—"}</td>
                      <td>{s.billingCycle === "annual" ? "Annual" : s.billingCycle === "one-time" ? "One-time" : "Monthly"}</td>
                      <td className="num">{formatMoney(s.cost, s.currency)}{s.billingCycle === "annual" ? "/yr" : s.billingCycle === "one-time" ? " once" : ""}</td>
                      <td className="num">{formatMoney(monthly, s.currency)}</td>
                      <td className="num">{formatMoney(periodCost.toDecimalPlaces(2), s.currency)}</td>
                      <td>{status?.name}</td>
                      <td>{s.billingCycle === "one-time" ? "—" : displayDate(s.nextRenewalDate)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            </div>
          </div>
        )) : (
          <div className="empty-state"><h3>No services in this report</h3><p>Adjust the filters above, or add services to your workspace first.</p></div>
        )}
      </section>
    </>
  );
}
