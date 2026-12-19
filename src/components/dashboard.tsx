"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowUpRightIcon, PlusIcon, MagnifyingGlassIcon, SlidersHorizontalIcon, CalendarBlankIcon, WarningOctagonIcon, ArrowRightIcon, CheckCircleIcon } from "@phosphor-icons/react";
import Decimal from "decimal.js";
import { formatMoney, monthlyCost, monthlyTotals } from "@/lib/billing";
import { displayDate, shortDate, values, type Service, type Snapshot } from "@/lib/model";
import { moneyAtRisk, overdueTrialDeadlines, upcomingDecisions } from "@/lib/decisions";
import { ServiceLogo } from "./service-logo";

export function Dashboard({ data, href, onUpdateService }: {
  data: Snapshot;
  href: (params?: Record<string, string>) => string;
  onUpdateService: (service: Service, message: string) => void;
}) {
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("");
  const [status, setStatus] = useState("");
  const [value, setValue] = useState("");
  const [tag, setTag] = useState("");
  const [showCancelled, setShowCancelled] = useState(false);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const statuses = new Map(data.statuses.map((s) => [s.id, s]));
  const categories = new Map(data.categories.map((c) => [c.id, c]));
  const totals = monthlyTotals(data.services.map((s) => ({
    ...s, includeInMonthlyTotal: statuses.get(s.statusId)?.includeInMonthlyTotal ?? false,
  })));
  const activeCount = data.services.filter((s) => statuses.get(s.statusId)?.kind === "active").length;
  const trialCount = data.services.filter((s) => statuses.get(s.statusId)?.kind === "trial").length;
  const trialServices = data.services
    .filter((s) => statuses.get(s.statusId)?.kind === "trial" && s.trialEnd)
    .sort((a, b) => (a.trialEnd ?? "").localeCompare(b.trialEnd ?? ""));
  const today = new Date().toISOString().slice(0, 10);
  const trialUrgency = (end: string | null) => {
    if (!end) return "green";
    const days = Math.ceil((Date.parse(`${end}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`)) / 86400000);
    return days <= 7 ? "red" : days <= 30 ? "yellow" : "green";
  };
  const due = upcomingDecisions(data.services, data.statuses, today, 7)
    .filter((e) => e.kind === "trial" || ["Cancel", "Undecided"].includes(e.service.renewalDecision));
  const overdue = overdueTrialDeadlines(data.services, data.statuses, today);
  const riskTotals = moneyAtRisk(data.services, data.statuses, today);
  const riskText = Object.entries(riskTotals).length
    ? Object.entries(riskTotals).map(([currency, amount]) => formatMoney(amount, currency)).join(" + ")
    : "";
  const cancelledStatusId = data.statuses.find((s) => s.kind === "cancelled")?.id;
  const filtered = data.services.filter((s) =>
    (showCancelled || statuses.get(s.statusId)?.kind !== "cancelled") &&
    (!category || s.categoryId === category) && (!status || s.statusId === status) &&
    (!value || s.valueRating === value) && (!tag || s.businessTagIds.includes(tag)) &&
    s.name.toLowerCase().includes(search.toLowerCase().trim()),
  ).sort((a, b) => a.name.localeCompare(b.name));
  const filterCount = [category, status, value, tag].filter(Boolean).length;
  const clear = () => { setSearch(""); setCategory(""); setStatus(""); setValue(""); setTag(""); setShowCancelled(false); };
  const ordered = <T extends { sortOrder: number }>(items: T[]) => [...items].sort((a, b) => a.sortOrder - b.sortOrder);
  const breakdown = ordered(data.categories).map((c) => {
    const members = data.services.filter((s) => s.categoryId === c.id);
    const byCurrency = monthlyTotals(members.map((s) => ({
      ...s, includeInMonthlyTotal: statuses.get(s.statusId)?.includeInMonthlyTotal ?? false,
    })));
    const peak = Object.values(byCurrency).reduce((max, amount) => Decimal.max(max, amount), new Decimal(0));
    return { category: c, count: members.length, byCurrency, peak };
  }).filter((row) => row.count > 0)
    .sort((a, b) => b.peak.comparedTo(a.peak) || a.category.sortOrder - b.category.sortOrder);
  const breakdownPeak = breakdown.reduce((max, row) => Decimal.max(max, row.peak), new Decimal(0));

  return (
    <>
      <div className="page-heading">
        <div><h1>Your software, accounted for.</h1><p>A clear view of what you pay for. And what’s worth keeping.</p></div>
        <Link className="button primary" href={href({ service: "new" })}><PlusIcon size={18} />Add service</Link>
      </div>

      <section className="spend-overview" aria-label="Spending overview">
        <div className="monthly-summary">
          <span className="field-label">Total monthly spend</span>
          {Object.entries(totals).length ? Object.entries(totals).map(([currency, cost]) => (
            <div className="total-line" key={currency}><strong>{formatMoney(cost, currency)}</strong><span>{currency}<br />per month</span></div>
          )) : <div className="total-line"><strong>$0.00</strong><span>USD<br />per month</span></div>}
          <p>Annual plans spread over 12 months. One-time costs excluded.</p>
        </div>
        <div className="overview-stat"><span className="field-label">Active services</span><strong>{activeCount.toString().padStart(2, "0")}</strong><p>Tools in your current stack</p></div>
        <div className="overview-stat trial-stat">
          <div className="trial-info">
            <span className="field-label">On trial</span>
            <strong>{trialCount.toString().padStart(2, "0")}</strong>
            <p>Try it. Then decide.</p>
          </div>
          {trialServices.length > 0 && (
            <div className="trial-list">
              {trialServices.map((s) => (
                <Link className={`trial-item urgency-${trialUrgency(s.trialEnd)}`} key={s.id} href={href({ service: s.id })} title={`${s.name} · trial ends ${displayDate(s.trialEnd)}`}>
                  <span className="trial-ring"><ServiceLogo name={s.name} website={s.website} logoUrl={s.logoUrl} color={categories.get(s.categoryId)?.color ?? "#64748b"} /></span>
                  <span className="trial-item-text">
                    <span className="trial-item-name">{s.name}</span>
                    <span className="trial-date">ends {shortDate(s.trialEnd)}</span>
                  </span>
                </Link>
              ))}
            </div>
          )}
        </div>
      </section>

      {overdue.length > 0 && (
        <section className="cancel-alert" aria-label="Past cancel-by dates">
          <WarningOctagonIcon size={24} weight="fill" />
          <div className="cancel-alert-main">
            <strong>Did you cancel? {overdue.length === 1 ? "A trial is" : `${overdue.length} trials are`} past the cancel-by date.</strong>
            <div className="cancel-alert-list">
              {overdue.map((s) => (
                <div className="cancel-alert-item" key={s.id}>
                  <span className="cancel-alert-name">{s.name}<small>cancel by was {displayDate(s.cancelBy)}</small></span>
                  <span className="cancel-alert-actions">
                    <button type="button" className="button secondary small" onClick={() => onUpdateService({ ...s, renewalDecision: "Keep", decidedOn: today }, `${s.name} marked as keeping`)}>I’m keeping it</button>
                    {cancelledStatusId && <button type="button" className="button danger-outline small" onClick={() => onUpdateService({ ...s, statusId: cancelledStatusId }, `${s.name} marked cancelled`)}>Mark cancelled</button>}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      {due.length > 0 ? (
        <section className="attention-bar" aria-label="Upcoming decisions">
          <CalendarBlankIcon size={23} />
          <div><strong>{due.length} {due.length === 1 ? "decision needs" : "decisions need"} your attention{riskText ? ` · ${riskText} at risk` : ""}</strong>
            <p>{due.slice(0, 2).map((e) => `${e.service.name} · ${e.kind === "trial" ? "cancel by" : "renews"} ${displayDate(e.date)}`).join("  /  ")}{due.length > 2 ? ` · +${due.length - 2} more` : ""}</p>
          </div>
          <Link href={href({ service: due[0].service.id })}>Review next <ArrowRightIcon size={18} /></Link>
        </section>
      ) : <div className="all-clear"><CheckCircleIcon size={20} />No decisions due in the next 7 days.</div>}

      {breakdown.length > 0 && (
        <section className="category-breakdown" aria-labelledby="category-heading">
          <div className="section-heading">
            <div className="heading-with-count"><h2 id="category-heading">Spend by category</h2><span>{breakdown.length}</span></div>
            <span className="breakdown-hint">Select a category to filter your services</span>
          </div>
          <div className="breakdown-list">
            {breakdown.map(({ category: c, count, byCurrency, peak }) => (
              <button key={c.id} type="button" className="breakdown-row" aria-pressed={category === c.id}
                onClick={() => { setCategory(category === c.id ? "" : c.id); setFiltersOpen(true); }}>
                <span className="breakdown-name"><i style={{ background: c.color }} />{c.name}<small>{count} {count === 1 ? "service" : "services"}</small></span>
                <span className="breakdown-bar" aria-hidden="true"><i style={{ width: `${breakdownPeak.isZero() ? 0 : peak.div(breakdownPeak).mul(100).toNumber()}%`, background: c.color }} /></span>
                <span className="breakdown-total">{Object.entries(byCurrency).map(([cur, amount]) => formatMoney(amount, cur)).join(" + ")}</span>
              </button>
            ))}
          </div>
        </section>
      )}

      <section className="subscriptions" aria-labelledby="services-heading">
        <div className="section-heading">
          <div className="heading-with-count"><h2 id="services-heading">Your services</h2><span>{filtered.length}</span></div>
          <label className="check-label"><input type="checkbox" checked={showCancelled} onChange={(e) => setShowCancelled(e.target.checked)} />Show cancelled</label>
        </div>
        <div className="filter-bar">
          <label className="search-input"><MagnifyingGlassIcon size={19} /><span className="sr-only">Search services</span><input type="search" placeholder="Search your services…" value={search} onChange={(e) => setSearch(e.target.value)} /></label>
          <button className="button secondary filters-toggle" onClick={() => setFiltersOpen(!filtersOpen)} aria-expanded={filtersOpen} aria-controls="service-filters"><SlidersHorizontalIcon size={18} />Filters{filterCount ? ` (${filterCount})` : ""}</button>
          <div className={`filter-selects ${filtersOpen ? "open" : ""}`}>
            <select aria-label="Filter by category" value={category} onChange={(e) => setCategory(e.target.value)}><option value="">All categories</option>{ordered(data.categories).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select>
            <select aria-label="Filter by status" value={status} onChange={(e) => { setStatus(e.target.value); if (statuses.get(e.target.value)?.kind === "cancelled") setShowCancelled(true); }}><option value="">All statuses</option>{ordered(data.statuses).map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select>
            <select aria-label="Filter by value" value={value} onChange={(e) => setValue(e.target.value)}><option value="">All value ratings</option>{values.map((v) => <option key={v}>{v}</option>)}</select>
            <select aria-label="Filter by business" value={tag} onChange={(e) => setTag(e.target.value)}><option value="">All businesses</option>{ordered(data.businessTags).map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}</select>
          </div>
        </div>
        {(filterCount > 0 || search) && <div className="filter-summary"><span>{filtered.length} matching services · monthly total includes your whole stack</span><button className="text-button" onClick={clear}>Clear filters</button></div>}
        {filtered.length ? (
          <div className="service-grid">{filtered.map((service) => (
            <ServiceCard key={service.id} service={service} data={data} href={href({ service: service.id })} color={categories.get(service.categoryId)?.color ?? "#64748b"} />
          ))}</div>
        ) : (
          <div className="empty-state"><h3>{data.services.length ? "No services match these filters" : "A little clarity starts here"}</h3><p>{data.services.length ? "Try a different name or clear your filters to see your stack." : "Add your first subscription to see what your software costs each month."}</p>
            {data.services.length ? <button className="button secondary" onClick={clear}>Clear filters</button> : <Link className="button primary" href={href({ service: "new" })}>Add your first service</Link>}
          </div>
        )}
      </section>
      <p className="dashboard-footnote">Monthly spend excludes statuses marked out of totals. Trial prices after conversion are saved separately.</p>
    </>
  );
}

function ServiceCard({ service, data, href, color }: { service: Service; data: Snapshot; href: string; color: string }) {
  const category = data.categories.find((c) => c.id === service.categoryId);
  const status = data.statuses.find((s) => s.id === service.statusId);
  const days = service.trialEnd ? Math.ceil((Date.parse(`${service.trialEnd}T00:00:00Z`) - Date.parse(`${new Date().toISOString().slice(0, 10)}T00:00:00Z`)) / 86400000) : null;
  return (
    <Link href={href} className={`service-card ${status?.kind === "cancelled" ? "cancelled-card" : ""}`} aria-label={`Edit ${service.name}`}>
      <div className="card-top"><ServiceLogo name={service.name} website={service.website} logoUrl={service.logoUrl} color={color} /><span className={`status-badge status-${status?.kind ?? "active"}`}><span />{status?.name}</span></div>
      <div className="card-name"><h3>{service.name}</h3><ArrowUpRightIcon size={18} /></div>
      <p className="plan-name">{service.planName || "No plan name"}</p>
      <div className="card-price"><strong>{formatMoney(monthlyCost(service.cost, service.billingCycle), service.currency)}</strong><span>{service.currency} / mo</span></div>
      <p className="billing-note">{service.billingCycle === "annual" ? `${formatMoney(service.cost, service.currency)} billed annually` : service.billingCycle === "one-time" ? `${formatMoney(service.cost, service.currency)} one-time purchase` : "Billed monthly"}{status?.includeInMonthlyTotal === false ? " · excluded" : ""}</p>
      <div className="card-classification"><span className="category-tag"><i style={{ background: color }} />{category?.name}</span><span className={`value-label ${service.valueRating === "Vital" ? "vital" : ""}`}>{service.valueRating === "Vital" && <CheckCircleIcon size={14} weight="fill" />}{service.valueRating}</span></div>
      <div className="card-footer"><CalendarBlankIcon size={15} /><span>{service.hasTrial && status?.kind === "trial" ? days !== null && days < 0 ? "Trial ended" : `Trial · ${days} days left` : service.billingCycle === "one-time" ? "No renewal" : "Next renewal"}</span><strong>{displayDate(service.hasTrial && status?.kind === "trial" ? service.trialEnd : service.nextRenewalDate)}</strong></div>
    </Link>
  );
}
