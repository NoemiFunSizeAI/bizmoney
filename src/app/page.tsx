import { Suspense } from "react";
import { connection } from "next/server";
import { WalletIcon, ArrowRightIcon } from "@phosphor-icons/react/dist/ssr";
import { loadSnapshot } from "@/db/snapshot";
import { createDemoSnapshot } from "@/lib/sample-data";
import { BizMoneyApp } from "@/components/bizmoney-app";

export default function Home({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  return <Suspense fallback={<main className="main-content loading-state" id="main-content" role="status">Opening BizMoney…</main>}><Workspace searchParams={searchParams} /></Suspense>;
}

async function Workspace({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await connection();
  const isDemo = (await searchParams).demo === "1";
  if (isDemo) return <BizMoneyApp initialData={createDemoSnapshot()} isDemo />;
  if (process.env.DATABASE_URL && process.env.NODE_ENV === "development" && !process.env.VERCEL) {
    let data;
    try { data = await loadSnapshot(); }
    catch {
      return <Welcome error="Your database could not load. Check the connection and run npm run db:migrate, then reload. You can still explore the demo." />;
    }
    return <BizMoneyApp initialData={data} isDemo={false} />;
  }
  return <Welcome />;
}

function Welcome({ error }: { error?: string }) {
  return (
    <main className="welcome-page" id="main-content">
      <div className="brand"><span className="brand-mark"><WalletIcon size={24} weight="duotone" /></span>BizMoney<span className="brand-period">.</span></div>
      <div className="welcome-content">
        <h1>Your software.<br />Your money.<br /><span>A clearer picture.</span></h1>
        <p>One place for every subscription your businesses pay for. Know what it costs, what renews next, and what’s worth keeping.</p>
        {error && <p className="error-banner" role="alert">{error}</p>}
        <form action="/" method="get"><button name="demo" value="1" className="button primary">Enter demo<ArrowRightIcon size={19} /></button></form>
        <p className="helper">12 sample services. No email or password needed.</p>
        <details className="connection-help"><summary>Connect my own database</summary><p>Add your Neon connection string as <code>DATABASE_URL</code> in <code>.env.local</code>. Then run <code>npm run db:migrate</code> and <code>npm run db:seed</code>, restart the dev server, and reload this page. Private database access is local until admin login is added.</p></details>
      </div>
      <footer>A little clarity for your business.</footer>
    </main>
  );
}
