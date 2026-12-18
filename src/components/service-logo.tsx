"use client";

import { useState } from "react";

export function ServiceLogo({ name, website, logoUrl, color }: {
  name: string; website: string | null; logoUrl: string | null; color: string;
}) {
  let source = logoUrl;
  if (!source && website) {
    try { source = new URL("/favicon.ico", website).href; } catch { source = null; }
  }
  const [failedSource, setFailedSource] = useState<string | null>(null);
  return (
    <span className="service-logo" aria-hidden="true">
      {source && source !== failedSource ? (
        // Arbitrary favicons load directly in the browser, avoiding a server-side URL proxy.
        // eslint-disable-next-line @next/next/no-img-element
        <img src={source} alt="" width={32} height={32} loading="lazy" referrerPolicy="no-referrer" onError={() => setFailedSource(source)} />
      ) : <span style={{ color }}>{name.trim().charAt(0).toUpperCase() || "B"}</span>}
    </span>
  );
}
