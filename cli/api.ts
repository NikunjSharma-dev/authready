import catalogue from "../data/composio.json";
import type { toContract } from "../lib/format";
import { closeNames, edits, exact, nameKey as key, type Row } from "../lib/names";
import type { Guide, RunEvent } from "../lib/schema";
import type { Answer } from "../lib/unstick";
import { clean, cleanAll } from "./term";

export const BASE = (process.env.AUTHREADY_URL || "https://authready-five.vercel.app").replace(/\/+$/, "");
if (!/^https:\/\/|^http:\/\/(localhost|127\.0\.0\.1)(:|\/|$)/.test(BASE)) { console.error("AUTHREADY_URL must start with https://"); process.exit(2); }
/** code 1: failed. 2: wrong usage. 3: the name fits several apps. */
export class Fail extends Error { constructor(message: string, public code = 1, public extra: Record<string, unknown> = {}) { super(clean(String(message))); } }

async function call(path: string, init: RequestInit = {}, ms = 25_000) {
  try { return await fetch(BASE + path, { ...init, signal: AbortSignal.timeout(ms) }); }
  catch (e) { throw new Fail((e as Error).name === "TimeoutError" ? "AuthReady took too long to answer. Try again." : `Could not reach ${BASE}. Check your connection.`); }
}
const post = (body: unknown): RequestInit => ({ method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });

export type Contract = ReturnType<typeof toContract>;
/** The public JSON puts the creation route under "protocol". The shared code expects a Guide. */
export const fromContract = (c: Contract) => ({ ...c, discoveredMeta: c.protocol.discoveredMeta ?? undefined, automation: { route: c.protocol.route, summary: { text: c.protocol.mechanism, evidence: [] }, docUrl: c.protocol.docUrl, starterScopes: c.protocol.starterScopes, ...(c.protocol.scopeSeparator === "," ? { scopeSeparator: "," } : {}) } }) as unknown as Guide;

const slugify = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 50);
const host = (q: string) => (/^(https?:\/\/)?[\w-]+(\.[\w-]+)+(\/|$)/.test(q) ? q.replace(/^https?:\/\//, "").replace(/^www\./, "").split("/")[0].toLowerCase() : "");

export async function bySlug(slug: string): Promise<Contract | null> {
  const r = await call(`/g/${encodeURIComponent(slug)}.json`);
  if (r.status === 404) return null;
  if (!r.ok) throw new Fail(`AuthReady answered with an error (${r.status}). Try again.`);
  return cleanAll(await r.json());
}
export async function markdown(slug: string) {
  const r = await call(`/g/${encodeURIComponent(slug)}.md`);
  if (!r.ok) throw new Fail(`AuthReady answered with an error (${r.status}). Try again.`);
  return cleanAll(await r.text());
}
/** A saved guide for a name or website, without starting research. */
export async function saved(q: string): Promise<Contract | null> {
  const h = host(q), g = await bySlug(slugify(h ? h.split(".").at(-2)! : q.replace(/\s*\([^)]*\)$/, "")) || "app");
  const want = h || host(q.match(/\(([^)]+)\)$/)?.[1] || "");
  return g && want && g.app.domain.split(".").at(-2) !== want.split(".").at(-2) ? null : g;
}

/** Runs the live agent. Returns the slug of the finished guide. */
export async function research(q: string, fresh: boolean, onEvent: (e: RunEvent) => void, stop?: AbortSignal): Promise<string> {
  let r: Response;
  const quit = new AbortController();
  stop?.addEventListener("abort", () => quit.abort());
  // The server sends a heartbeat every 10 seconds, so 40 silent seconds means it is gone.
  let quiet = setTimeout(() => quit.abort(), 40_000);
  try {
    r = await fetch(`${BASE}/api/generate`, { ...post({ q, fresh, picked: /\([^)]+\.[^)]+\)$/.test(q) }), signal: quit.signal });
    if (r.status === 400) throw new Fail((await r.json()).error, 2);
    if (!r.ok || !r.body) throw new Fail(`The research could not start (${r.status}). Try again.`);
    const text = new TextDecoder();
    let buf = "";
    for await (const chunk of r.body as unknown as AsyncIterable<Uint8Array>) {
      clearTimeout(quiet); quiet = setTimeout(() => quit.abort(), 40_000);
      buf += text.decode(chunk, { stream: true });
      const lines = buf.split("\n"); buf = lines.pop()!;
      for (const l of lines) {
        if (!l.trim()) continue;
        const e = cleanAll(JSON.parse(l)) as RunEvent;
        if (e.t === "done") return e.slug;
        if (e.t === "error") throw new Fail(e.text);
        if (e.t === "choose") throw new Fail(`"${q}" could mean several apps. Run it again with one of these:`, 3, { options: e.options.map((o) => ({ ...o, query: `${o.name} (${o.domain})` })) });
        onEvent(e);
      }
    }
  } catch (e) {
    if (e instanceof Fail) throw e;
  } finally { clearTimeout(quiet); }
  throw new Fail("The connection dropped before the guide was finished. Try again.");
}

export async function unstick(slug: string, problem: string): Promise<Answer> {
  const r = await call("/api/unstick", post({ slug, problem }), 180_000);
  const body = await r.json().catch(() => ({ error: "AuthReady sent an answer we could not read. Try again." }));
  if (!r.ok) throw new Fail(body.error);
  return cleanAll(body);
}

export type Hit = { name: string; toolkit: string; auth: "managed" | "own" };
const rows = catalogue as unknown as Row[];
export const known = (q: string) => !!exact(q, rows);
/** Names in the catalogue this was probably meant to be. */
export const close = (q: string) => closeNames(q, rows).map((r) => r[0]);
/** Composio's OAuth catalogue ships with the CLI, so search is instant and works offline. */
export function search(q: string, max: number): Hit[] {
  const k = key(q);
  if (!k) return [];
  const rank = (n: string, id: string) => (key(n) === k ? 0 : key(n).startsWith(k) ? 1 : 2) * 10 + (/_MCP$/.test(id) ? 5 : 0);
  return rows.filter((r) => key(r[0]).includes(k))
    .sort((a, b) => rank(a[0], a[1]) - rank(b[0], b[1]) || a[0].length - b[0].length).slice(0, max)
    .map(([name, toolkit, m]) => ({ name, toolkit, auth: m ? "managed" : "own" }));
}

const COMMANDS = ["guide", "steps", "prep", "stuck", "search", "agent", "help"];
/** "authready stpes slack" and "authready check gmail" are mistakes, not apps to research. Returns what to say, or nothing. */
export function notCommand(words: string[]): string | null {
  const [w, ...rest] = words, all = words.join(" ");
  if (known(all)) return null;
  const meant = COMMANDS.find((c) => edits(w.toLowerCase(), c) <= (c.length > 4 ? 2 : 1) && w[0]?.toLowerCase() === c[0]);
  const app = rest.join(" ");
  if (meant && (rest.length || edits(w.toLowerCase(), meant) === 1)) return `"${w}" is not a command. Did you mean: authready ${[meant, app].filter(Boolean).join(" ")}\nIf it is an app, run: authready guide ${JSON.stringify(all)}`;
  if (app && known(app) && !close(all).length) return `"${w}" is not a command. Did you mean: authready guide ${app}\nIf "${all}" is an app, run: authready guide ${JSON.stringify(all)}`;
  return null;
}

/** npx keeps the first copy it downloads for a URL, so an old version has to say that it is old. */
export const newer = (a: string, b: string) => { const x = a.split(".").map(Number), y = b.split(".").map(Number), i = x.findIndex((n, k) => n !== y[k]); return i >= 0 && x[i] > y[i]; };
export async function update(mine: string) {
  try { const { version } = await (await call("/cli.json", {}, 1500)).json(); return /^\d+\.\d+\.\d+$/.test(version) && newer(version, mine) ? (version as string) : null; } catch { return null; }
}
