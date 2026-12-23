"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { closeNames, exact, nameKey as key, type Row } from "@/lib/names";

/** Search over Composio's OAuth catalogue. It loads on first focus, so it costs nothing until someone types. */
export default function Ask({ ready, saved = [] }: { ready: Record<string, string>; saved?: string[] }) {
  const [q, set] = useState("");
  const [rows, setRows] = useState<Row[]>([]);
  const [open, setOpen] = useState(false);
  const [at, setAt] = useState(-1);
  const router = useRouter();
  const load = () => { setOpen(true); if (!rows.length) import("@/data/composio.json").then((m) => setRows(m.default as unknown as Row[])).catch(() => {}); };
  const k = key(q);
  const rank = (r: Row) => (key(r[0]) === k ? 0 : key(r[0]).startsWith(k) ? 1 : 2) * 10 + (/_MCP$/.test(r[1]) ? 5 : 0);
  const found = k.length > 1 ? rows.filter((r) => key(r[0]).includes(k)).sort((a, b) => rank(a) - rank(b) || a[0].length - b[0].length).slice(0, 6) : [];
  // Nothing contains what was typed, so show what it was probably meant to be.
  const hits = found.length ? found : closeNames(q, rows);
  const show = open && hits.length > 0;
  const go = (name: string, id?: string) => router.push(id && ready[id] ? `/g/${ready[id]}` : `/generate?q=${encodeURIComponent(name)}`);
  return (
    <form className="ask-box" onSubmit={(e) => { e.preventDefault(); const h = (show ? hits[at] : undefined) || exact(q, rows); if (h) go(h[0], h[1]); else if (q.trim()) go(q.trim()); }}
      onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false); }}>
      <div className="ask field">
        <label htmlFor="q" className="sr-only">App name or website</label>
        <input id="q" value={q} onChange={(e) => { set(e.target.value); setAt(-1); load(); }} onFocus={load} maxLength={120} placeholder="App name or website" autoComplete="off" required
          role="combobox" aria-expanded={show} aria-controls="hits" aria-autocomplete="list" aria-activedescendant={show && at >= 0 ? `hit-${at}` : undefined}
          onKeyDown={(e) => {
            if (!show) return;
            if (e.key === "ArrowDown") { e.preventDefault(); setAt((at + 1) % hits.length); }
            if (e.key === "ArrowUp") { e.preventDefault(); setAt(at <= 0 ? hits.length - 1 : at - 1); }
            if (e.key === "Escape") setOpen(false);
          }} />
        <button className="btn">Get the guide</button>
      </div>
      <p className="sr-only" role="status">{open && k.length > 1 && rows.length ? `${hits.length} ${hits.length === 1 ? "app" : "apps"} found` : ""}</p>
      <ul id="hits" role="listbox" aria-label="Apps in Composio's OAuth catalogue" hidden={!show}>
        {hits.map((h, i) => (
          <li key={h[1]} id={`hit-${i}`} role="option" aria-selected={i === at} onMouseEnter={() => setAt(i)} onMouseDown={(e) => { e.preventDefault(); go(h[0], h[1]); }}>
            <b>{h[0]}</b><span className={h[2] ? "tag blue" : "tag"}>{h[2] ? "Managed by Composio" : "Bring your own app"}</span><span className="soft small">{ready[h[1]] || saved.some((s) => key(s) === key(h[0])) ? "Guide ready" : "Research live"}</span>
          </li>
        ))}
      </ul>
    </form>
  );
}
