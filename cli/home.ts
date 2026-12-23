import { emitKeypressEvents } from "node:readline";
import { banner, SPIN } from "./art";
import { search, type Hit } from "./api";
import type { RunEvent } from "../lib/schema";
import { days } from "./art";
import { amber, blue, bold, clip, dim, green, grey, io, pad, red, Region, sleep, wrap } from "./term";

export const TAGLINE = "How long until your OAuth app is approved?";
export async function intro() {
  if (!io.motion || io.rows < 12) { for (const l of banner(1, dim(TAGLINE))) console.log(l); return; }
  const r = new Region(), t0 = Date.now();
  for (let p = 0; p < 1; ) { p = Math.min(1, (Date.now() - t0) / 900); r.draw(banner(p, dim(TAGLINE.slice(0, Math.ceil(TAGLINE.length * p))))); await sleep(24); }
  r.keep();
}

type Key = { name?: string; ctrl?: boolean; sequence?: string };
/** Runs a small keyboard screen until `on` returns a value. Ctrl+C always quits. */
export function keys<T>(view: () => string[], on: (k: Key, ch: string) => T | undefined): Promise<T> {
  const input = process.stdin, r = new Region();
  emitKeypressEvents(input);
  input.setRawMode(true); input.resume();
  r.draw(view());
  return new Promise((done) => {
    const press = (ch: string | undefined, k: Key) => {
      if (k.ctrl && k.name === "c") { r.clear(); process.exit(130); }
      const v = on(k, ch || "");
      if (v === undefined) return r.draw(view());
      input.off("keypress", press); input.setRawMode(false); input.pause(); r.clear(); done(v);
    };
    input.on("keypress", press);
  });
}

/** Search over Composio's catalogue as you type. Any other name goes to the live agent. */
export function ask(): Promise<string | null> {
  let q = "", at = 0, hits: Hit[] = [];
  const pick = () => { hits = search(q, 6); at = Math.min(at, hits.length); };
  return keys<string | null>(() => {
    const rows = [...hits.map((h) => ({ a: h.name, b: h.auth === "managed" ? blue("managed by Composio") : grey("bring your own app") })), ...(q.trim() && !hits.some((h) => h.name.toLowerCase() === q.trim().toLowerCase()) ? [{ a: `Look up "${q.trim()}"`, b: grey("any app or website") }] : [])];
    return ["", `  ${blue("❯")} ${q || dim("App name or website")}${q ? blue("▏") : ""}`, "", ...rows.map((r, i) => `  ${i === at ? blue("▌") : " "} ${i === at ? bold(pad(clip(r.a, 34), 36)) : pad(clip(r.a, 34), 36)}${r.b}`), "", `  ${dim(q ? "↑↓ choose   enter open   esc clear" : "Type to search 1,089 apps. esc quits.")}`];
  }, (k, ch) => {
    if (k.name === "escape") { if (!q) return null; q = ""; at = 0; pick(); return; }
    if (k.name === "return") return q.trim() ? (hits[at]?.name ?? q.trim()) : undefined;
    if (k.name === "down") { at = Math.min(at + 1, Math.max(0, hits.length)); if (at === hits.length && hits.some((h) => h.name.toLowerCase() === q.trim().toLowerCase())) at--; return; }
    if (k.name === "up") { at = Math.max(0, at - 1); return; }
    if (k.name === "backspace") { q = [...q].slice(0, -1).join(""); at = 0; pick(); return; }
    if (!k.ctrl && /^[^\u0000-\u001f\u007f]+$/.test(ch) && q.length < 120) { q += ch; at = 0; pick(); }
  });
}

export function menu(title: string, rows: { id: string; name: string; about: string }[]): Promise<string | null> {
  let at = 0;
  const num = (i: number) => (i < 9 ? `${i + 1}  ` : "   ");
  const wide = Math.min(30, Math.max(...rows.map((r) => r.name.length)) + 3);
  return keys<string | null>(() => ["", `  ${bold(title)}`, "", ...rows.map((r, i) => `  ${i === at ? blue("▌") : " "} ${dim(num(i))}${i === at ? bold(pad(r.name, wide)) : pad(r.name, wide)}${dim(r.about)}`), "", `  ${dim(`1-${Math.min(9, rows.length)} or enter to open   ↑↓ choose   esc back`)}`], (k, ch) => {
    if (/^[1-9]$/.test(ch) && rows[Number(ch) - 1]) return rows[Number(ch) - 1].id;
    if (k.name === "escape" || k.name === "q") return null;
    if (k.name === "return") return rows[at].id;
    if (k.name === "down" || k.name === "j") at = (at + 1) % rows.length;
    if (k.name === "up" || k.name === "k") at = (at + rows.length - 1) % rows.length;
  });
}

/** Progress of a live run: a moving screen for people, one line per event on stderr for agents. */
export function progress(q: string) {
  const t0 = Date.now(), secs = () => Math.round((Date.now() - t0) / 1000);
  const steps = new Map<string, Extract<RunEvent, { t: "step" }>>(), pages: string[] = [], tests: (boolean | null)[] = [];
  let name = q, line = "", tick = 0;
  const region = io.pretty && io.motion ? new Region() : null;
  const view = () => {
    const w = io.width - 4, spin = blue(SPIN[tick % SPIN.length]);
    return ["", `  ${spin} ${bold(`Researching ${name}`)}  ${grey(`${secs()}s`)}${dim("  most apps take 30 to 60 seconds")}`, "", `  ${days(Math.min(w, 72), 1, (tick % 46) / 46)}`, "",
      ...[...steps.values()].map((s) => `  ${s.state === "run" ? spin : s.state === "warn" ? amber("!") : green("✓")} ${s.state === "run" ? s.text : dim(s.text)}`),
      ...(tests.length ? ["", `  ${grey("Live checks")}  ${tests.map((t) => (t ? green("●") : t === false ? red("●") : grey("○"))).join(" ")}`] : []),
      ...(pages.length ? ["", `  ${grey(`Pages read  ${pages.length}`)}`, ...pages.slice(-3).map((p) => `  ${dim(p)}`)] : []),
      ...(line ? ["", ...wrap(line, Math.min(w, 84)).map((l) => `  ${bold(l)}`)] : []), ""];
  };
  const timer = region && setInterval(() => { tick++; region.draw(view()); }, 80);
  if (!region) console.error(`Researching ${q} live. This takes 30 to 90 seconds.`);
  return {
    on(e: RunEvent) {
      if (e.t === "app") name = e.name;
      if (e.t === "step") { steps.set(e.id, e); if (!region) console.error(`[${secs()}s] ${e.state === "run" ? "..." : e.state === "warn" ? "warn" : "done"} ${e.text}`); }
      if (e.t === "source") pages.push(e.source.title || e.source.url);
      if (e.t === "test") tests.push(e.pass);
      if (e.t === "partial") line = (e.draft as { headline?: string })?.headline || line;
    },
    end(ok: boolean) {
      if (timer) clearInterval(timer);
      region?.clear();
      const text = `Researched in ${secs()}s: ${pages.length} pages read, ${tests.length} live checks`;
      if (ok) { if (region) console.log(`\n  ${green("✓")} ${dim(text)}`); else console.error(text); }
    },
  };
}
