"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { ArrowLeftIcon, UploadSimpleIcon, TrashIcon, CheckIcon, FloppyDiskIcon } from "@phosphor-icons/react";
import { cycles, decisions, offsetDate, serviceSchema, values, type Service, type Snapshot } from "@/lib/model";
import { formatMoney, monthlyCost } from "@/lib/billing";
import { ServiceLogo } from "./service-logo";

export function ServiceEditor({ service, data, isNew, onSave, onDelete, onBack, onDirty }: {
  service: Service; data: Snapshot; isNew: boolean;
  onSave: (service: Service) => Promise<void>; onDelete: (id: string) => Promise<void>;
  onBack: () => void; onDirty: (dirty: boolean) => void;
}) {
  const [draft, setDraft] = useState(service);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const dirty = JSON.stringify(draft) !== JSON.stringify(service);
  useEffect(() => { onDirty(dirty); return () => onDirty(false); }, [dirty, onDirty]);
  useEffect(() => {
    const handler = (event: BeforeUnloadEvent) => { if (dirty) event.preventDefault(); };
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [dirty]);
  function set<K extends keyof Service>(key: K, value: Service[K]) {
    setDraft((previous) => ({ ...previous, [key]: value }));
    setErrors((previous) => ({ ...previous, [key]: "" }));
  }
  const sorted = <T extends { sortOrder: number }>(items: T[]) => [...items].sort((a, b) => a.sortOrder - b.sortOrder);
  const category = data.categories.find((c) => c.id === draft.categoryId);
  let monthly = "—";
  try { monthly = formatMoney(monthlyCost(draft.cost, draft.billingCycle), draft.currency); } catch { /* Invalid draft stays editable. */ }

  const field = (key: keyof Service, label: string, type = "text", helper?: string) => (
    <Field name={key} label={label} error={errors[key]} helper={helper}>
      <input id={key} name={key} type={type} value={typeof draft[key] === "string" ? draft[key] as string : ""}
        onChange={(e) => set(key, (e.target.value || null) as Service[typeof key])}
        aria-invalid={Boolean(errors[key])} aria-describedby={errors[key] || helper ? `${key}-help` : undefined}
        step={type === "number" ? "0.01" : undefined} min={type === "number" ? "0" : undefined}
        maxLength={key === "name" || key === "planName" ? 120 : key === "paymentMethodNickname" ? 80 : undefined}
      />
    </Field>
  );

  async function upload(file?: File) {
    if (!file) return;
    setError("");
    if (!["image/png", "image/jpeg", "image/webp"].includes(file.type) || file.size > 5 * 1024 * 1024) {
      setError("Choose a PNG, JPEG, or WebP image under 5 MB."); return;
    }
    setUploading(true);
    const objectUrl = URL.createObjectURL(file);
    try {
      const image = new Image();
      image.src = objectUrl;
      await image.decode();
      const scale = Math.min(1, 256 / Math.max(image.width, image.height));
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(image.width * scale));
      canvas.height = Math.max(1, Math.round(image.height * scale));
      const context = canvas.getContext("2d");
      if (!context) throw new Error("Image processing unavailable");
      context.drawImage(image, 0, 0, canvas.width, canvas.height);
      const url = canvas.toDataURL("image/webp", 0.85);
      if (url.length > 250_000) throw new Error("Image too large");
      set("logoUrl", url);
    } catch { setError("This image could not be read. Try a smaller PNG, JPEG, or WebP."); }
    finally { URL.revokeObjectURL(objectUrl); setUploading(false); if (fileInput.current) fileInput.current.value = ""; }
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault(); setError("");
    const normalized = { ...draft, name: draft.name ?? "", cost: draft.cost ?? "", currency: draft.currency?.toUpperCase() ?? "" };
    const result = serviceSchema.safeParse(normalized);
    if (!result.success) {
      const issues: Record<string, string> = {};
      result.error.issues.forEach((issue) => { issues[String(issue.path[0])] ??= issue.message; });
      setErrors(issues); setError("Check the highlighted fields before saving.");
      requestAnimationFrame(() => formRef.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus());
      return;
    }
    setBusy(true);
    try { await onSave(result.data); }
    catch (error) { setError(error instanceof Error ? error.message : "Could not save. Try again."); }
    finally { setBusy(false); }
  }

  return (
    <div className="editor-page">
      <button className="back-link" onClick={onBack}><ArrowLeftIcon size={18} />All services</button>
      <div className="page-heading"><div><h1>{isNew ? "Add a service" : service.name}</h1><p>{isNew ? "Give this subscription a place in your stack." : "The details, the cost, and your next decision."}</p></div><div className="editor-monthly"><span>Monthly equivalent</span><strong>{monthly}<small> {draft.currency} / mo</small></strong></div></div>
      <form ref={formRef} onSubmit={submit} noValidate>
        {error && <div role="alert" className="error-banner">{error}</div>}
        <fieldset disabled={busy} className="editor-fields">
          <section className="form-section">
            <div className="form-section-heading"><h2>Service details</h2><p>The essentials, all in one place.</p></div>
            <div className="form-section-body">
              <div className="logo-editor">
                <ServiceLogo name={draft.name ?? ""} website={draft.website} logoUrl={draft.logoUrl} color={category?.color ?? "#64748b"} />
                <div><div className="logo-actions"><button type="button" className="button secondary small" disabled={uploading} onClick={() => fileInput.current?.click()}><UploadSimpleIcon size={17} />{uploading ? "Preparing…" : "Upload logo"}</button>
                  {draft.logoUrl && <button type="button" className="text-button" onClick={() => set("logoUrl", null)}>Use website logo</button>}</div>
                  <p className="helper">Auto-loaded from the website. PNG, JPEG, or WebP up to 5 MB.</p>
                  <input className="sr-only" type="file" ref={fileInput} tabIndex={-1} aria-label="Upload service logo" accept="image/png,image/jpeg,image/webp" onChange={(e) => void upload(e.target.files?.[0])} />
                  {errors.logoUrl && <p className="field-error">{errors.logoUrl}</p>}
                </div>
              </div>
              <div className="form-grid">
                {field("name", "Service name")}
                {field("website", "Website", "url", "Use the full address, such as https://example.com.")}
                {field("planName", "Plan name")}
                <Field name="categoryId" label="Category" error={errors.categoryId}><select id="categoryId" value={draft.categoryId} onChange={(e) => set("categoryId", e.target.value)}>{sorted(data.categories).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></Field>
                <Field name="statusId" label="Status" error={errors.statusId}><select id="statusId" value={draft.statusId} onChange={(e) => set("statusId", e.target.value)}>{sorted(data.statuses).map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select></Field>
                <Field name="valueRating" label="Value to your business"><select id="valueRating" value={draft.valueRating} onChange={(e) => set("valueRating", e.target.value as Service["valueRating"])}>{values.map((value) => <option key={value}>{value}</option>)}</select></Field>
              </div>
              <fieldset className="tag-picker"><legend>Business tags</legend><p className="helper">Select every business that uses this service.</p><div>{sorted(data.businessTags).map((tag) => (
                <label key={tag.id} className={`tag-option ${draft.businessTagIds.includes(tag.id) ? "selected" : ""}`}><input type="checkbox" checked={draft.businessTagIds.includes(tag.id)} onChange={(e) => set("businessTagIds", e.target.checked ? [...draft.businessTagIds, tag.id] : draft.businessTagIds.filter((id) => id !== tag.id))} />{tag.name}</label>
              ))}</div></fieldset>
            </div>
          </section>
          <section className="form-section">
            <div className="form-section-heading"><h2>Billing</h2><p>Record what you actually pay. We’ll do the monthly math.</p></div>
            <div className="form-grid form-section-body">
              {field("cost", "Cost per billing cycle", "number")}
              <Field name="currency" label="Currency" error={errors.currency} helper="Three-letter code, e.g. USD, CAD, EUR."><input id="currency" value={draft.currency ?? ""} maxLength={3} onChange={(e) => set("currency", e.target.value.toUpperCase())} aria-invalid={Boolean(errors.currency)} /></Field>
              <Field name="billingCycle" label="Billing cycle"><select id="billingCycle" value={draft.billingCycle} onChange={(e) => set("billingCycle", e.target.value as Service["billingCycle"])}>{cycles.map((cycle) => <option key={cycle} value={cycle}>{cycle === "one-time" ? "One-time" : cycle === "annual" ? "Annual" : "Monthly"}</option>)}</select></Field>
              {field("startDate", "Start date", "date")}
              {field("paymentMethodNickname", "Payment method nickname", "text", "A nickname only, like “Business Visa”. Never a full card or account number.")}
              {field("loginEmail", "Login email", "email")}
            </div>
          </section>
          <section className="form-section">
            <div className="form-section-heading"><h2>Trial</h2><p>Know when to make the call.</p></div>
            <div className="form-section-body">
              <label className="check-label trial-toggle"><input type="checkbox" checked={draft.hasTrial} onChange={(e) => set("hasTrial", e.target.checked)} />This service has a trial</label>
              {draft.hasTrial && <div className="form-grid">
                {field("trialStart", "Trial start", "date")}
                <Field name="trialEnd" label="Trial end" error={errors.trialEnd}><input type="date" id="trialEnd" value={draft.trialEnd ?? ""} aria-invalid={Boolean(errors.trialEnd)} onChange={(e) => {
                  const next = e.target.value || null;
                  setDraft((previous) => ({
                    ...previous, trialEnd: next,
                    cancelBy: next && (!previous.cancelBy || (previous.trialEnd && previous.cancelBy === offsetDate(previous.trialEnd, -2))) ? offsetDate(next, -2) : previous.cancelBy,
                  }));
                }} /></Field>
                {field("priceAfterTrial", "Price after trial", "number", "Amount charged per billing cycle when the trial ends.")}
                {field("cancelBy", "Cancel by", "date", "Defaults to two days before the trial ends.")}
              </div>}
            </div>
          </section>
          <section className="form-section">
            <div className="form-section-heading"><h2>Next renewal</h2><p>Make a decision before another charge.</p></div>
            <div className="form-grid form-section-body">
              {field("nextRenewalDate", "Next renewal date", "date")}
              <Field name="renewalDecision" label="Renewal decision"><select id="renewalDecision" value={draft.renewalDecision} onChange={(e) => {
                const next = e.target.value as Service["renewalDecision"];
                setDraft((previous) => ({ ...previous, renewalDecision: next, decidedOn: next === "Undecided" ? null : previous.decidedOn ?? new Date().toISOString().slice(0, 10) }));
              }}>{decisions.map((decision) => <option key={decision}>{decision}</option>)}</select></Field>
              {field("decidedOn", "Decided on", "date")}
              {field("decisionNote", "Decision note")}
            </div>
          </section>
          <section className="form-section">
            <div className="form-section-heading"><h2>Notes</h2><p>What you use it for. What to remember.</p></div>
            <div className="form-section-body"><Field name="notes" label="Your notes" error={errors.notes}><textarea id="notes" rows={4} value={draft.notes ?? ""} onChange={(e) => set("notes", e.target.value || null)} maxLength={10000} /></Field></div>
          </section>
          <div className="save-bar"><span className="save-state">{dirty ? "You have unsaved changes" : <><CheckIcon size={16} />All changes saved</>}</span><div><button type="button" className="button secondary" onClick={onBack}>Cancel</button><button className="button primary" type="submit" disabled={uploading}><FloppyDiskIcon size={18} />{busy ? "Saving…" : isNew ? "Add service" : "Save changes"}</button></div></div>
        </fieldset>
      </form>
      {!isNew && <section className="danger-zone"><div><h2>Delete this service</h2><p>Prefer to keep its history? Set the status to Cancelled instead.</p></div>
        {confirmDelete ? <div className="delete-confirm" role="alert"><p>Permanently delete <strong>{service.name}</strong>? This cannot be undone.</p><div><button className="button secondary" disabled={busy} onClick={() => setConfirmDelete(false)}>Keep service</button><button className="button danger" disabled={busy} onClick={async () => { setBusy(true); try { await onDelete(service.id); } catch (error) { setError(error instanceof Error ? error.message : "Could not delete."); } finally { setBusy(false); } }}>Delete permanently</button></div></div>
          : <button className="button danger-outline" disabled={busy} onClick={() => setConfirmDelete(true)}><TrashIcon size={17} />Delete service</button>}
      </section>}
    </div>
  );
}

function Field({ name, label, error, helper, children }: { name: string; label: string; error?: string; helper?: string; children: ReactNode }) {
  return <div className="field"><label htmlFor={name}>{label}</label>{children}{(error || helper) && <p id={`${name}-help`} className={error ? "field-error" : "helper"}>{error || helper}</p>}</div>;
}
