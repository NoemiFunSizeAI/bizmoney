"use client";

import { useState } from "react";
import { ArrowUpIcon, ArrowDownIcon, PencilSimpleIcon, PlusIcon, CheckIcon, XIcon, ArrowCounterClockwiseIcon } from "@phosphor-icons/react";
import { statusKinds, type Category, type BusinessTag, type Status, type Snapshot, type Mutation, type LookupList } from "@/lib/model";

export function Settings({ data, onChange, isDemo = false, onResetDemo }: { data: Snapshot; onChange: (change: Mutation, message: string) => Promise<void>; isDemo?: boolean; onResetDemo?: () => void }) {
  const [tab, setTab] = useState<LookupList>("categories");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const titles = { categories: "Categories", businessTags: "Business tags", statuses: "Statuses" };
  const rows = [...data[tab]].sort((a, b) => a.sortOrder - b.sortOrder);
  async function change(mutation: Mutation, message: string) {
    setError(""); setBusy(true);
    try { await onChange(mutation, message); }
    catch (error) { const message = error instanceof Error ? error.message : "Could not save."; setError(message); throw error; }
    finally { setBusy(false); }
  }
  async function reorder(index: number, direction: number) {
    const ids = rows.map((row) => row.id);
    [ids[index], ids[index + direction]] = [ids[index + direction], ids[index]];
    try { await change({ type: "reorder", list: tab, ids }, "Order updated"); } catch { /* Shown inline. */ }
  }
  return (
    <>
      <div className="page-heading"><div><h1>A stack that fits your business.</h1><p>Make the categories and labels your own. Your services stay connected.</p></div></div>
      <div className="settings-layout">
        <nav className="settings-tabs" aria-label="Settings lists">{(Object.keys(titles) as LookupList[]).map((key) => <button key={key} aria-pressed={tab === key} onClick={() => { setTab(key); setError(""); }} className={tab === key ? "selected" : ""}>{titles[key]}<span>{data[key].length}</span></button>)}</nav>
        <section className="settings-panel" aria-labelledby="list-heading">
          <div className="section-heading"><div><h2 id="list-heading">{titles[tab]}</h2><p>{tab === "categories" ? "Group similar tools and give each category a small color cue." : tab === "businessTags" ? "Connect a service to one business or several." : "Rename statuses while keeping their meaning and cost rules."}</p></div></div>
          {error && <div role="alert" className="error-banner">{error}</div>}
          <p className="helper">Use the arrows to change the order in filters and forms.</p>
          <div className="lookup-list">
            {rows.map((row, index) => (
              <div className="lookup-row" key={row.id}>
                <div className="reorder-controls"><button className="icon-button" aria-label={`Move ${row.name} up`} disabled={busy || index === 0} onClick={() => void reorder(index, -1)}><ArrowUpIcon size={16} /></button><button className="icon-button" aria-label={`Move ${row.name} down`} disabled={busy || index === rows.length - 1} onClick={() => void reorder(index, 1)}><ArrowDownIcon size={16} /></button></div>
                <LookupEditor key={`${row.id}-${row.name}-${"color" in row ? row.color : ""}`} row={row} list={tab} busy={busy} save={change} count={data.services.filter((service) => tab === "categories" ? service.categoryId === row.id : tab === "statuses" ? service.statusId === row.id : service.businessTagIds.includes(row.id)).length} />
              </div>
            ))}
          </div>
          <LookupEditor key={`new-${tab}-${rows.length}`} list={tab} busy={busy} save={change} sortOrder={rows.length ? Math.max(...rows.map((r) => r.sortOrder)) + 1 : 0} />
        </section>
      </div>
      {isDemo && onResetDemo && (
        <section className="settings-panel demo-panel" aria-labelledby="demo-heading">
          <div className="section-heading"><div><h2 id="demo-heading">Demo workspace</h2><p>You’re exploring with sample data. Everything you change stays in this browser.</p></div></div>
          <button type="button" className="button secondary" onClick={onResetDemo}><ArrowCounterClockwiseIcon size={16} />Reset demo data</button>
          <p className="helper">Restores the original sample services, categories, tags, and statuses, and removes uploaded logos.</p>
        </section>
      )}
    </>
  );
}

function LookupEditor({ row, list, save, busy, sortOrder = 0, count = 0 }: {
  row?: Category | BusinessTag | Status; list: LookupList; busy: boolean; count?: number; sortOrder?: number;
  save: (change: Mutation, message: string) => Promise<void>;
}) {
  const [editing, setEditing] = useState(!row);
  const [name, setName] = useState(row?.name ?? "");
  const [color, setColor] = useState(row && "color" in row ? row.color : "#0f766e");
  const [kind, setKind] = useState<Status["kind"]>(row && "kind" in row ? row.kind : "active");
  const [included, setIncluded] = useState(row && "includeInMonthlyTotal" in row ? row.includeInMonthlyTotal : true);
  if (!editing && row) return (
    <div className="lookup-display">
      <div>{"color" in row && <i className="color-swatch" style={{ background: row.color }} />}<strong>{row.name}</strong><span className="helper">{count} {count === 1 ? "service" : "services"}{"includeInMonthlyTotal" in row ? row.includeInMonthlyTotal ? " · included in totals" : " · excluded from totals" : ""}</span></div>
      <button className="icon-button" aria-label={`Edit ${row.name}`} onClick={() => setEditing(true)} disabled={busy}><PencilSimpleIcon size={19} /></button>
    </div>
  );
  return (
    <form className={`lookup-edit ${!row ? "lookup-add" : ""}`} onSubmit={async (event) => {
      event.preventDefault();
      const base = { id: row?.id ?? crypto.randomUUID(), name: name.trim(), sortOrder: row?.sortOrder ?? sortOrder };
      const mutation: Mutation = list === "categories" ? { type: "save-category", item: { ...base, color } } : list === "businessTags" ? { type: "save-tag", item: base } : { type: "save-status", item: { ...base, kind, includeInMonthlyTotal: included } };
      try { await save(mutation, row ? "Label updated" : "Label added"); setEditing(!row); if (!row) setName(""); } catch { /* Parent displays error. */ }
    }}>
      {!row && <h3>Add {list === "categories" ? "a category" : list === "businessTags" ? "a business tag" : "a status"}</h3>}
      <div className="lookup-inputs">
        {list === "categories" && <input type="color" value={color} onChange={(e) => setColor(e.target.value)} aria-label={`${row?.name ?? "New category"} color`} disabled={busy} />}
        <input aria-label={row ? `Rename ${row.name}` : `New ${list === "categories" ? "category" : list === "businessTags" ? "business tag" : "status"} name`} value={name} onChange={(e) => setName(e.target.value)} required maxLength={120} placeholder={list === "categories" ? "e.g. Accounting" : list === "businessTags" ? "e.g. New venture" : "e.g. Evaluating"} disabled={busy} />
        <button type="submit" className={`button ${row ? "secondary" : "primary"}`} disabled={busy || !name.trim()}>{row ? <CheckIcon size={17} /> : <PlusIcon size={17} />}{row ? "Save" : "Add"}</button>
        {row && <button type="button" className="icon-button" aria-label={`Cancel editing ${row.name}`} disabled={busy} onClick={() => { setName(row.name); setEditing(false); }}><XIcon size={18} /></button>}
      </div>
      {list === "statuses" && <div className="status-options"><label>Meaning<select value={kind} onChange={(e) => setKind(e.target.value as Status["kind"])} disabled={busy}>{statusKinds.map((kind) => <option key={kind} value={kind}>{kind.replace("_", " ")}</option>)}</select></label><label className="check-label"><input type="checkbox" checked={included} onChange={(e) => setIncluded(e.target.checked)} disabled={busy} />Include in monthly total</label></div>}
    </form>
  );
}
