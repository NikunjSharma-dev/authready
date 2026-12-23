"use client";
import { useEffect, useState } from "react";
import { NOBODY, readDomain, type Yours } from "@/lib/yours";
import { Tick } from "./Guide";

const KEY = "authready:yours";
/** Name and domain, remembered in this browser for every guide. */
export function useYours(off: boolean) {
  const [yours, set] = useState<Yours>(NOBODY);
  useEffect(() => {
    if (off) return;
    // Saved in the browser, so it can only be read after hydration.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    try { const v = JSON.parse(localStorage.getItem(KEY) || "null"); if (v) set({ name: String(v.name || ""), domain: String(v.domain || "") }); } catch {}
  }, [off]);
  return [yours, (v: Yours) => { set(v); try { localStorage.setItem(KEY, JSON.stringify(v)); } catch {} }] as const;
}

export default function YoursBar({ value, onChange }: { value: Yours; onChange: (v: Yours) => void }) {
  const domain = readDomain(value.domain), odd = !!value.domain.trim() && !domain;
  return (
    <section id="yours" className="yours" aria-labelledby="yours-title">
      <div><h2 id="yours-title">Make it yours</h2><p id="yours-help" className="soft small" aria-live="polite">{odd ? "Enter a domain, such as acme.com." : domain ? `Every URL, config and prompt below now uses ${domain}.` : "Fills in every URL, config and prompt below. It stays in this browser."}</p></div>
      <div><label className="lab" htmlFor="your-name">App name</label><input id="your-name" className="field" value={value.name} maxLength={35} placeholder="My agent" autoComplete="off" onChange={(e) => onChange({ ...value, name: e.target.value })} /></div>
      <div><label className="lab" htmlFor="your-domain">Your domain</label><div className="with-tick"><input id="your-domain" className="field" value={value.domain} placeholder="acme.com" inputMode="url" spellCheck={false} autoCapitalize="off" autoComplete="off" aria-invalid={odd} aria-describedby="yours-help" onChange={(e) => onChange({ ...value, domain: e.target.value })} /><Tick on={!!domain} /></div></div>
    </section>
  );
}
