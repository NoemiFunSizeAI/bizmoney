"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowRightIcon, CalendarBlankIcon } from "@phosphor-icons/react";
import { formatMoney, monthlyCost } from "@/lib/billing";
import { decisions, displayDate, type Service, type Snapshot } from "@/lib/model";
import { moneyAtRisk, upcomingDecisions, type DecisionEntry } from "@/lib/decisions";
import { ServiceLogo } from "./service-logo";

const WEEKDAYS = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"];

function isoFor(year: number, month: number, day: number) {
  return new Date(Date.UTC(year, month, day)).toISOString().slice(0, 10);
}

export function Renewals({ data, href, onUpdateService }: {
  data: Snapshot;
  href: (params?: Record<string, string>) => string;
  onUpdateService: (service: Service, message: string) => void;
}) {
  const [horizon, setHorizon] = useState<"30" | "90" | "all">("30");
  const [selectedDay, setSelectedDay] = useState("");
  const today = new Date().toISOString().slice(0, 10);
  const statuses = useMemo(() => new Map(data.statuses.map((s) => [s.id, s])), [data.statuses]);
  const categories = useMemo(() => new Map(data.categories.map((c) => [c.id, c])), [data.categories]);

  const calendarEntries = useMemo(
    () => upcomingDecisions(data.services, data.statuses, today, 60),
    [data.services, data.statuses, today],
  );
  const entries = useMemo(
    () => upcomingDecisions(data.services, data.statuses, today, horizon === "all" ? 3650 : Number(horizon)),
    [data.services, data.statuses, today, horizon],
  );
  const visible = selectedDay ? entries.filter((e) => e.date === selectedDay) : entries;
  const riskTotals = moneyAtRisk(data.services, data.statuses, today);
  const riskText = Object.entries(riskTotals).length
    ? Object.entries(riskTotals).map(([currency, amount]) => formatMoney(amount, currency)).join(" + ")
    : "";

  const marks = useMemo(() => {
    const map = new Map<string, { items: { service: Service; kind: "trial" | "renewal"; color: string }[] }>();
    for (const e of calendarEntries) {
      const list = map.get(e.date) ?? { items: [] };
      list.items.push({ service: e.service, kind: e.kind, color: categories.get(e.service.categoryId)?.color ?? "#64748b" });
      map.set(e.date, list);
    }
    return map;
  }, [calendarEntries, categories]);

  const now = new Date();
  const months = [0, 1].map((offset) => {
    const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + offset, 1));
    return { year: d.getUTCFullYear(), month: d.getUTCMonth() };
  });

  function decide(service: Service, decision: string) {
    onUpdateService({ ...service, renewalDecision: decision as Service["renewalDecision"], decidedOn: today }, `${service.name} decision saved`);
  }

  return (
    <>
      <div className="page-heading">
        <div><h1>Renewals &amp; decisions</h1><p>Everything coming due, with the decision recorded before it bills.</p></div>
      </div>

      {riskText ? (
        <section className="attention-bar" aria-label="Money at risk">
          <CalendarBlankIcon size={23} />
          <div><strong>{riskText} at risk in the next 7 days</strong>
            <p>Trials ending and renewals marked Cancel or Undecided. Decide before they charge.</p>
          </div>
          <Link href={href()}>Review on dashboard <ArrowRightIcon size={18} /></Link>
        </section>
      ) : <div className="all-clear">Nothing at risk in the next 7 days.</div>}

      <section className="renewal-calendar" aria-label="Renewal calendar">
        <div className="calendar-months">
          {months.map(({ year, month }) => (
            <MonthGrid key={`${year}-${month}`} year={year} month={month} marks={marks} selectedDay={selectedDay}
              onPick={(iso) => setSelectedDay(selectedDay === iso ? "" : iso)} today={today} />
          ))}
        </div>
        <div className="calendar-legend">
          <span><i className="legend-ring legend-trial" />Trial cancel-by</span>
          <span><i className="legend-ring legend-renewal" />Renewal</span>
          <span className="calendar-hint">{selectedDay ? `Showing ${displayDate(selectedDay)} — click the day again to clear.` : "Click a day to filter the list."}</span>
        </div>
      </section>

      <section className="subscriptions" aria-labelledby="upcoming-heading">
        <div className="section-heading">
          <div className="heading-with-count"><h2 id="upcoming-heading">Coming up</h2><span>{visible.length}</span></div>
          <label className="check-label">Show
            <select className="horizon-select" value={horizon} onChange={(e) => { setHorizon(e.target.value as typeof horizon); setSelectedDay(""); }}>
              <option value="30">Next 30 days</option>
              <option value="90">Next 90 days</option>
              <option value="all">All upcoming</option>
            </select>
          </label>
        </div>
        {visible.length ? (
          <div className="renewal-list">
            {visible.map((entry) => {
              const category = categories.get(entry.service.categoryId);
              return <RenewalRow key={`${entry.kind}-${entry.service.id}`} entry={entry}
                category={category?.name} categoryColor={category?.color ?? "#64748b"}
                statusName={statuses.get(entry.service.statusId)?.name}
                href={href({ service: entry.service.id })} onDecide={decide} />;
            })}
          </div>
        ) : (
          <div className="empty-state"><h3>{entries.length ? "Nothing on this day" : "Nothing coming up"}</h3>
            <p>{entries.length ? "Pick another day or clear the filter." : "No trials or renewals in this window. Enjoy the calm."}</p>
            {selectedDay && <button className="button secondary" onClick={() => setSelectedDay("")}>Show all</button>}
          </div>
        )}
      </section>
    </>
  );
}

type CalMark = { items: { service: Service; kind: "trial" | "renewal"; color: string }[] };

function MonthGrid({ year, month, marks, selectedDay, onPick, today }: {
  year: number; month: number;
  marks: Map<string, CalMark>;
  selectedDay: string; onPick: (iso: string) => void; today: string;
}) {
  const daysInMonth = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  const lead = new Date(Date.UTC(year, month, 1)).getUTCDay();
  const prevDays = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const cells: { day: number; iso: string; outside: boolean }[] = [];
  for (let i = lead; i > 0; i--) {
    const d = prevDays - i + 1;
    cells.push({ day: d, iso: isoFor(year, month - 1, d), outside: true });
  }
  for (let d = 1; d <= daysInMonth; d++) cells.push({ day: d, iso: isoFor(year, month, d), outside: false });
  for (let d = 1; cells.length % 7; d++) cells.push({ day: d, iso: isoFor(year, month + 1, d), outside: true });

  const title = new Intl.DateTimeFormat("en-US", { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(Date.UTC(year, month, 1)));
  const prefix = `${year}-${String(month + 1).padStart(2, "0")}`;
  const itemCount = [...marks.entries()].filter(([iso]) => iso.startsWith(prefix)).reduce((n, [, m]) => n + m.items.length, 0);

  return (
    <div className="calendar-month">
      <header className="calendar-month-head">
        <h3>{title}</h3>
        <span className="cal-count">{itemCount} {itemCount === 1 ? "item" : "items"}</span>
      </header>
      <div className="cal-weekdays">{WEEKDAYS.map((d) => <span key={d}>{d}</span>)}</div>
      <div className="cal-grid">
        {cells.map((cell) => {
          const mark = marks.get(cell.iso);
          const cls = `cal-cell${cell.iso === today ? " today" : ""}${cell.iso === selectedDay ? " selected" : ""}${cell.outside ? " outside" : ""}`;
          const inner = (
            <>
              <span className="cal-day">{cell.day}</span>
              {mark && (
                <span className="cal-logos">
                  {mark.items.slice(0, 3).map((item, i) => (
                    <span key={i} className={`cal-logo ${item.kind}`}>
                      <ServiceLogo name={item.service.name} website={item.service.website} logoUrl={item.service.logoUrl} color={item.color} />
                    </span>
                  ))}
                  {mark.items.length > 3 && <span className="cal-more">+{mark.items.length - 3}</span>}
                </span>
              )}
            </>
          );
          return cell.outside && !mark ? (
            <span key={cell.iso} className={`${cls} static`}>{inner}</span>
          ) : (
            <button key={cell.iso} type="button" className={cls} onClick={() => onPick(cell.iso)}
              title={mark ? mark.items.map((item) => `${item.service.name} · ${item.kind === "trial" ? "trial cancel-by" : "renewal"}`).join("\n") : undefined}
              aria-label={mark ? `${displayDate(cell.iso)}: ${mark.items.map((item) => item.service.name).join(", ")}` : displayDate(cell.iso)}>
              {inner}
            </button>
          );
        })}
      </div>
    </div>
  );
}

function RenewalRow({ entry, category, categoryColor, statusName, href, onDecide }: {
  entry: DecisionEntry; category?: string; categoryColor: string; statusName?: string; href: string;
  onDecide: (service: Service, decision: string) => void;
}) {
  const { service: s } = entry;
  const monthly = monthlyCost(s.cost, s.billingCycle);
  return (
    <div className={`renewal-row ${entry.overdue ? "overdue" : ""}`}>
      <ServiceLogo name={s.name} website={s.website} logoUrl={s.logoUrl} color={categoryColor} />
      <div className="renewal-main">
        <div className="renewal-name">
          <Link href={href}>{s.name}</Link>
          <span className={`renewal-kind ${entry.kind}`}>{entry.kind === "trial" ? "Trial" : "Renewal"}</span>
          {entry.overdue && <span className="overdue-tag">Overdue</span>}
        </div>
        <p>{category ?? "Uncategorized"} · {formatMoney(monthly, s.currency)}/mo{s.billingCycle === "annual" ? ` (${formatMoney(s.cost, s.currency)}/yr)` : ""}
          {entry.kind === "trial" && s.trialEnd ? ` · trial ends ${displayDate(s.trialEnd)}` : ""} · {statusName}</p>
      </div>
      <div className="renewal-date">
        <strong>{displayDate(entry.date)}</strong>
        <span>{entry.overdue ? `${Math.max(1, -entry.daysLeft)} days overdue` : entry.daysLeft === 0 ? "today" : `in ${entry.daysLeft} days`}</span>
      </div>
      <label className="renewal-decision">Decision
        <select value={s.renewalDecision} onChange={(e) => onDecide(s, e.target.value)} aria-label={`Decision for ${s.name}`}>
          {decisions.map((d) => <option key={d} value={d}>{d}</option>)}
        </select>
      </label>
      <span className="renewal-decided">{s.decidedOn ? `Decided ${displayDate(s.decidedOn)}` : "Not decided"}</span>
    </div>
  );
}
