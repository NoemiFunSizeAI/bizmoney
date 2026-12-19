"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { SquaresFourIcon, CalendarBlankIcon, ChartBarIcon, BookOpenIcon, GearSixIcon, ArrowUpRightIcon, CheckCircleIcon, WalletIcon } from "@phosphor-icons/react";
import { applyMutation, blankService, snapshotSchema, type Mutation, type Service, type Snapshot } from "@/lib/model";
import { createDemoSnapshot, migrateDemoSnapshot, restoreDemoSnapshot } from "@/lib/sample-data";
import { saveChange } from "@/app/actions";
import { Dashboard } from "./dashboard";
import { Renewals } from "./renewals";
import { Reports } from "./reports";
import { Guide } from "./guide";
import { ServiceEditor } from "./service-editor";
import { Settings } from "./settings";

const STORAGE_KEY = "bizmoney-demo-v1";

export function BizMoneyApp({ initialData, isDemo }: { initialData: Snapshot; isDemo: boolean }) {
  const [data, setData] = useState(initialData);
  const [ready, setReady] = useState(!isDemo);
  const [notice, setNotice] = useState("");
  const [storageError, setStorageError] = useState("");
  const [dirty, setDirty] = useState(false);
  const router = useRouter();
  const params = useSearchParams();
  const serviceId = params.get("service");
  const settings = params.get("settings") === "1";
  const reports = params.get("reports") === "1";
  const renewals = params.get("renewals") === "1";
  const guide = params.get("guide") === "1";

  useEffect(() => {
    if (!isDemo) return;
    let active = true;
    // Browser storage is read after hydration; the initial server render stays consistent.
    async function restore() {
      await Promise.resolve();
      if (!active) return;
      try {
        const saved = localStorage.getItem(STORAGE_KEY);
        if (saved) {
          const result = snapshotSchema.safeParse(JSON.parse(saved));
          if (result.success) {
            const migrated = migrateDemoSnapshot(result.data);
            if (migrated !== result.data) {
              try { localStorage.setItem(STORAGE_KEY, JSON.stringify(migrated)); } catch { /* Keep the in-memory copy. */ }
            }
            setData(migrated);
          }
          else setStorageError("The saved demo could not be restored. Fresh samples are shown.");
        } else setData(restoreDemoSnapshot());
      } catch { setStorageError("Browser storage is unavailable. Demo changes may not survive a refresh."); }
      setReady(true);
    }
    void restore();
    return () => { active = false; };
  }, [isDemo]);

  const href = useCallback((extra: Record<string, string> = {}) => {
    const query = new URLSearchParams(isDemo ? { demo: "1", ...extra } : extra);
    return query.size ? `/?${query}` : "/";
  }, [isDemo]);
  const updateService = (service: Service, message: string) => {
    void commit({ type: "save-service", service }, message).catch(() => {});
  };
  const newService = useMemo(() => serviceId === "new" ? blankService(data) : null, [serviceId, data]);
  const service = newService ?? data.services.find((s) => s.id === serviceId);
  function goHome() {
    if (dirty && !window.confirm("Discard your unsaved changes?")) return;
    setDirty(false); router.push(href());
  }
  async function commit(mutation: Mutation, message: string) {
    if (isDemo) {
      const next = applyMutation(data, mutation);
      try { localStorage.setItem(STORAGE_KEY, JSON.stringify(next)); }
      catch { throw new Error("The browser could not save this demo. Free some site storage or use a smaller logo, then try again."); }
      setData(next); setStorageError("");
    } else {
      const result = await saveChange(mutation);
      if (!result.data) throw new Error(result.error ?? "Could not save changes.");
      setData(result.data);
    }
    setNotice(message);
  }

  function resetDemo() {
    if (!window.confirm("Reset all demo services, labels, and uploaded logos to the original samples?")) return;
    const reset = createDemoSnapshot();
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(reset)); setData(reset); setDirty(false); setNotice("Demo reset"); router.push(href()); }
    catch { setStorageError("The demo could not be reset because browser storage is unavailable."); }
  }

  return (
    <div className="app-shell">
      <header className="app-header">
        <div className="header-inner">
          <Link className="brand" href={href()} onClick={(e) => { if (dirty && !window.confirm("Discard your unsaved changes?")) e.preventDefault(); }}><span className="brand-mark"><WalletIcon size={22} weight="duotone" /></span>BizMoney<span className="brand-period">.</span></Link>
          <nav className="main-nav" aria-label="Main navigation">
            <Link href={href()} aria-current={!settings && !reports && !renewals && !guide ? "page" : undefined} onClick={(e) => { if (dirty && !window.confirm("Discard your unsaved changes?")) e.preventDefault(); }}><SquaresFourIcon size={18} />Overview</Link>
            <Link href={href({ renewals: "1" })} aria-current={renewals ? "page" : undefined} onClick={(e) => { if (dirty && !window.confirm("Discard your unsaved changes?")) e.preventDefault(); }}><CalendarBlankIcon size={18} />Renewals</Link>
            <Link href={href({ reports: "1" })} aria-current={reports ? "page" : undefined} onClick={(e) => { if (dirty && !window.confirm("Discard your unsaved changes?")) e.preventDefault(); }}><ChartBarIcon size={18} />Reports</Link>
            <Link href={href({ guide: "1" })} aria-current={guide ? "page" : undefined} onClick={(e) => { if (dirty && !window.confirm("Discard your unsaved changes?")) e.preventDefault(); }}><BookOpenIcon size={18} />Guide</Link>
            <Link href={href({ settings: "1" })} aria-current={settings ? "page" : undefined} onClick={(e) => { if (dirty && !window.confirm("Discard your unsaved changes?")) e.preventDefault(); }}><GearSixIcon size={18} />Settings</Link>
          </nav>
          <div className="workspace-label"><span className="avatar">NR</span><span>Your workspace<small>{isDemo ? "Demo account" : "Personal workspace"}</small></span></div>
        </div>
      </header>
      {isDemo && <div className="demo-strip"><div><span>Demo workspace <span className="demo-copy">· Sample data. Changes stay in this browser. Reset lives in Settings.</span></span></div></div>}
      <main className="main-content" id="main-content">
        {storageError && <p role="alert" className="error-banner">{storageError}</p>}
        {notice && <div role="status" className="success-notice"><CheckCircleIcon size={17} />{notice}<button aria-label="Dismiss message" onClick={() => setNotice("")}>Dismiss</button></div>}
        {!ready ? <div className="loading-state" role="status">Opening your workspace…</div> : settings ? <Settings data={data} onChange={commit} isDemo={isDemo} onResetDemo={isDemo ? resetDemo : undefined} /> : guide ? <Guide href={href} /> : reports ? <Reports data={data} /> : renewals ? <Renewals data={data} href={href} onUpdateService={updateService} /> : serviceId ? service ? (
          <ServiceEditor key={service.id} service={service} data={data} isNew={serviceId === "new"} onDirty={setDirty} onBack={goHome}
            onSave={async (updated) => { await commit({ type: "save-service", service: updated }, serviceId === "new" ? "Service added" : "Service updated"); setDirty(false); router.push(href()); }}
            onDelete={async (id) => { await commit({ type: "delete-service", id }, "Service deleted"); setDirty(false); router.push(href()); }} />
        ) : <div className="empty-state"><h1>Service not found</h1><p>It may have been deleted from this workspace.</p><Link className="button primary" href={href()}>Back to overview</Link></div>
          : <Dashboard data={data} href={href} onUpdateService={updateService} />}
      </main>
      <footer className="app-footer"><span>BizMoney · A little clarity for your business.</span><span>Know what you pay for.<ArrowUpRightIcon size={14} /></span></footer>
    </div>
  );
}
