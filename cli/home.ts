import { banner, days, SPIN } from "./art";
import { search } from "./api";
import type { RunEvent } from "../lib/schema";
import { keys, space } from "./stage";
import { amber, blue, bold, clip, dim, green, grey, io, pad, red, Region, wrap } from "./term";

export const TAGLINE = "How long until your OAuth app is approved?";
let greeted = false;

/** Search over Composio's catalogue as you type. Any other name goes to the live agent. */
export async function ask(news: () => string[], open: { slug: string; done: number }[]): Promise<string | null> {
  let q = "", at = 0, warned = 0;
  type Row = { a: string; b: string; go: string };
  const begun: Row[] = open.slice(0, 5).map((o) => ({ a: o.slug[0].toUpperCase() + o.slug.slice(1).replace(/-/g, " "), b: grey(`${o.done} step${o.done === 1 ? "" : "s"} done`), go: o.slug }));
  const rows = (): Row[] => {
    const t = q.trim();
    if (!t) return begun;
    const hits = search(q, 6);
    return [...hits.map((h) => ({ a: h.name, b: h.auth === "managed" ? blue("managed by Composio") : grey("bring your own app"), go: h.name })), ...(hits.some((h) => h.name.toLowerCase() === t.toLowerCase()) ? [] : [{ a: `Look up "${t}"`, b: grey("any app or website"), go: t }])];
  };
  const first = !greeted; greeted = true;
  return keys<string | null>((p) => {
    const w = Math.min(io.width - 4, 76), list = rows(), line = grey("─".repeat(w)), said = news().flatMap((l) => l.split("\n"));
    const logo = space(0) >= 20 ? banner(p, dim(TAGLINE.slice(0, Math.ceil(TAGLINE.length * p)))) : ["", `  ${dim(TAGLINE)}`, ""];
    // The list keeps its height, so the search box stays still while you type.
    const found = Array.from({ length: 7 }, (_, i) => { const r = list[i]; return r ? `  ${i === at ? blue("▌") : " "} ${i === at ? bold(pad(clip(r.a, 34), 36)) : pad(clip(r.a, 34), 36)}${r.b}` : ""; });
    return { id: "home", center: true, body: [...logo, `  ${line}`, `  ${blue("❯")} ${q ? `${clip(q, w - 4)}${blue("▏")}` : `${blue("▏")}${dim("App name or website")}`}`, `  ${line}`, "", ...(!q && begun.length ? [`  ${grey("Carry on")}`] : []), ...found, ...said.map((l) => `  ${l}`)],
      foot: [Date.now() - warned < 3000 && !q ? bold("Press Esc again to exit") : dim(q ? "↑↓ choose   enter open   esc clear" : `${begun.length ? "↑↓ choose   enter open   " : "Type to search 1,089 apps   "}esc exit`)] };
  }, (k, ch) => {
    if (k.name === "escape") { if (!q) { if (Date.now() - warned < 3000) return null; warned = Date.now(); return; } q = ""; at = 0; return; }
    if (k.name === "return") return rows()[at]?.go;
    if (k.name === "down") { at = Math.max(0, Math.min(at + 1, rows().length - 1)); return; }
    if (k.name === "up") { at = Math.max(0, at - 1); return; }
    if (k.name === "backspace") { q = [...q].slice(0, -1).join(""); at = 0; return; }
    if (!k.ctrl && /^[^\u0000-\u001f\u007f]+$/.test(ch) && q.length < 120) { q += ch; at = 0; }
  }, { ms: first ? 900 : 0 });
}

type Choice = { id: string; name: string; about: string };
/** A numbered list. `above` draws what the choice is about, in the rows that are free. */
export function menu(title: string, rows: Choice[], opts: { above?: (p: number, rows: number) => string[]; note?: string; ms?: number; back?: string } = {}): Promise<string | null> {
  let at = 0;
  const wide = Math.min(30, Math.max(...rows.map((r) => r.name.length)) + 3);
  return keys<string | null>((p) => {
    const list = rows.map((r, i) => `  ${i === at ? blue("▌") : " "} ${dim(i < 9 ? `${i + 1}  ` : "   ")}${i === at ? bold(pad(r.name, wide)) : pad(r.name, wide)}${dim(r.about)}`), low = ["", ...list, ""];
    const foot = [...(opts.note ? [`${green("✓")} ${dim(opts.note)}`] : []), dim(`1-${Math.min(9, rows.length)} or enter to open   ↑↓ choose   esc ${opts.back || "back"}`)];
    return opts.above ? { id: "menu", crumb: title, body: opts.above(p, space(low.length, foot.length)), low, foot } : { id: "menu", body: ["", `  ${bold(title)}`, ...low], foot };
  }, (k, ch) => {
    if (/^[1-9]$/.test(ch) && rows[Number(ch) - 1]) return rows[Number(ch) - 1].id;
    if (k.name === "escape" || k.name === "q") return null;
    if (k.name === "return") return rows[at].id;
    if (k.name === "down" || k.name === "j") at = (at + 1) % rows.length;
    if (k.name === "up" || k.name === "k") at = (at + rows.length - 1) % rows.length;
  }, { ms: opts.ms });
}

/** Progress of a live run: a moving screen for people, one line per event on stderr for agents. On the full screen, `view` draws it instead. */
export function progress(q: string, staged = false) {
  const t0 = Date.now(), secs = () => Math.round((Date.now() - t0) / 1000);
  const steps = new Map<string, Extract<RunEvent, { t: "step" }>>(), pages: string[] = [], tests: (boolean | null)[] = [];
  let name = q, line = "", tick = 0;
  const region = !staged && io.pretty && io.motion ? new Region() : null, log = !staged && !region;
  const total = () => `Researched in ${secs()}s: ${pages.length} pages read, ${tests.length} live checks`;
  const view = () => {
    const w = io.width - 4, spin = blue(SPIN[tick % SPIN.length]);
    return ["", `  ${spin} ${bold(`Researching ${name}`)}  ${grey(`${secs()}s`)}${dim("  most apps take 30 to 60 seconds")}`, "", `  ${days(Math.min(w, 72), 1, (tick % 46) / 46)}`, "",
      ...[...steps.values()].map((s) => `  ${s.state === "run" ? spin : s.state === "warn" ? amber("!") : green("✓")} ${s.state === "run" ? s.text : dim(s.text)}`),
      ...(tests.length ? ["", `  ${grey("Live checks")}  ${tests.map((t) => (t ? green("●") : t === false ? red("●") : grey("○"))).join(" ")}`] : []),
      ...(pages.length ? ["", `  ${grey(`Pages read  ${pages.length}`)}`, ...pages.slice(-3).map((p) => `  ${dim(p)}`)] : []),
      ...(line ? ["", ...wrap(line, Math.min(w, 84)).map((l) => `  ${bold(l)}`)] : []), ""];
  };
  const timer = region && setInterval(() => { tick++; region.draw(view()); }, 80);
  if (log) console.error(`Researching ${q} live. This takes 30 to 90 seconds.`);
  return {
    live: () => steps.size > 0, total,
    view: () => { tick++; return steps.size ? view() : ["", `  ${blue(SPIN[tick % SPIN.length])} ${bold(`Opening ${name}`)}`]; },
    on(e: RunEvent) {
      if (e.t === "app") name = e.name;
      if (e.t === "step") { steps.set(e.id, e); if (log) console.error(`[${secs()}s] ${e.state === "run" ? "..." : e.state === "warn" ? "warn" : "done"} ${e.text}`); }
      if (e.t === "source") pages.push(e.source.title || e.source.url);
      if (e.t === "test") tests.push(e.pass);
      if (e.t === "partial") line = (e.draft as { headline?: string })?.headline || line;
    },
    end(ok: boolean) {
      if (timer) clearInterval(timer);
      region?.clear();
      if (ok && !staged) { if (region) console.log(`\n  ${green("✓")} ${dim(total())}`); else console.error(total()); }
    },
  };
}
