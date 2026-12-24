import type { Draft, Evidence, Label, Source } from "./schema";

export type Loaded = Source & { text: string };

/** Reduce markdown and typography differences so a copied quote can be found again. */
export function norm(s: string) {
  return s
    .replace(/!\[[^\]]*\]\([^)]*\)/g, " ")
    .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/[–—]/g, "-")
    .toLowerCase()
    .replace(/[^a-z0-9$%.:/@'-]+/g, " ")
    .replace(/[.:](?=\s|$)/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

export function quoteFound(quote: string, text: string) {
  const hay = norm(text);
  const parts = quote.split(/\.{3}|…/).map(norm).filter((p) => p.length > 0);
  return parts.length > 0 && parts.join("").length >= 12 && parts.every((p) => hay.includes(p));
}

/** The year in a dated address, such as a blog post or changelog entry. Normal docs pages have none. */
export const yearOf = (url: string) => { const y = URL.canParse(url) && new URL(url).pathname.match(/\/(20\d\d)[-/]\d\d?(?=[-/]|$)/)?.[1]; return y ? Number(y) : null; };
/** The year of the newest source, when every source behind a claim is a dated page at least two years old. */
export function stale(ev: Evidence[], sources: Map<string, Source>, now = new Date().getFullYear()) {
  const years = ev.map((e) => yearOf(sources.get(e.source)?.url || ""));
  return years.length && years.every((y) => y !== null && y <= now - 2) ? Math.max(...(years as number[])) : null;
}

/** Slack, Linear and Zoho ask for commas between scopes. The OAuth standard is a space. */
export const commaScopes = (text: string) => /\bcomma[- ](separated|delimited)[^.\n]{0,30}\bscopes?\b|\bscopes?\b[^.\n]{0,60}\b(separated|delimited) (by|with) (a )?commas?\b/i.test(text);

/** Web text sits between tags in a prompt, so it must not be able to close one of them. */
export const fence = (s: string) => s.replace(/<(?=\s*\/?\s*(source|results|problem|guide)\b)/gi, "‹");

/** The text around a quote. Markdown and line breaks can hide an exact match, so fall back to its first words. */
export function around(quote: string, text: string, before = 700, after = 900) {
  let i = text.toLowerCase().indexOf(quote.slice(0, 30).toLowerCase());
  if (i < 0) {
    const words = norm(quote.split(/\.{3}|…/)[0]).split(" ").slice(0, 5).map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
    i = text.search(new RegExp(words.join("[\\s\\S]{1,160}?"), "i"));
  }
  return i < 0 ? quote : text.slice(Math.max(0, i - before), i + quote.length + after);
}

/** Small models often change a word or two while copying. Swap in the page's own sentence when it is clearly the one meant. */
export function repairQuote(quote: string, text: string) {
  const want = [...new Set(norm(quote).split(" "))].filter((w) => w.length > 2);
  if (want.length < 5) return null;
  let best = "", top = 0;
  const plain = text.replace(/!\[[^\]]*\]\([^)]*\)/g, " ").replace(/\[([^\]]*)\]\([^)]*\)/g, "$1").replace(/[*`]+/g, "");
  const parts = plain.split(/(?<=[.!?])\s+|\n+/).map((s) => s.replace(/^[\s#>|*-]+/, "").trim()).filter(Boolean);
  // A quote may run over up to three neighbouring sentences.
  const spans = [1, 2, 3].flatMap((n) => parts.map((_, i) => parts.slice(i, i + n).join(" ")));
  for (const s of spans) {
    const words = new Set(norm(s).split(" "));
    if (words.size > 60) continue;
    const share = want.filter((w) => words.has(w)).length / want.length;
    if (share > top) { top = share; best = s; }
  }
  // Numbers must match exactly, or a repaired quote could change a fact.
  const nums = (x: string) => (norm(x).match(/\d+/g) || []).join();
  return top >= 0.8 && nums(quote) === nums(best) && quoteFound(best, text) ? best : null;
}

/** Forums on their own host, and forum pages on a provider's main site such as kite.trade/forum. */
export function isForum(raw: string) {
  if (!URL.canParse(raw)) return false;
  const u = new URL(raw);
  return /(community(hub)?|communities|forums?|discuss|answers)\./.test(u.hostname) || /\/(community|communities|forums?|discuss|discussions?)(\/|$)/i.test(u.pathname);
}

type Node = { path: string; text: string; evidence: Evidence[]; set: (text: string | null, ev: Evidence[]) => void };

/** Every place in a guide that carries evidence, in one flat list. */
export function claims(d: Draft): Node[] {
  const out: Node[] = [];
  const add = (path: string, o: { text: string; evidence: Evidence[] } | null | undefined) => {
    if (o) out.push({ path, text: o.text, evidence: o.evidence, set: (t, ev) => { if (t) o.text = t; o.evidence = ev; } });
  };
  add("needOwnApp", d.needOwnApp);
  add("wait.documented", d.wait.documented);
  add("wait.notice", d.wait.notice);
  d.wait.reports.forEach((c, i) => add(`wait.reports.${i}`, c));
  if (d.automation.route !== "console_only") add("automation", d.automation.summary);
  d.scopeTiers.forEach((t, i) => out.push({ path: `scopeTiers.${i}`, text: `${t.tier} (${[t.lets, ...t.scopes].join(", ")}). Needs: ${t.needs}`, evidence: t.evidence, set: (x, ev) => { if (x) t.needs = x; t.evidence = ev; } }));
  add("beforeApproval", d.beforeApproval);
  d.prerequisites.forEach((c, i) => add(`prerequisites.${i}`, c));
  d.steps.forEach((s, i) => out.push({ path: `steps.${i}`, text: `${s.title}. ${s.detail}`, evidence: s.evidence, set: (t, ev) => { if (t) s.detail = t; s.evidence = ev; } }));
  d.approvalChecklist.forEach((c, i) => add(`approvalChecklist.${i}`, c));
  d.gotchas.forEach((c, i) => add(`gotchas.${i}`, c));
  d.blockers.forEach((b, i) => out.push({ path: `blockers.${i}`, text: `${b.symptom} Fix: ${b.fix}`, evidence: b.evidence, set: (t, ev) => { if (t) b.fix = t; b.evidence = ev; } }));
  return out;
}

export function labelFor(ev: Evidence[], sources: Map<string, Source>): Label {
  const kinds = ev.map((e) => sources.get(e.source)?.kind);
  if (kinds.includes("test")) return "tested";
  if (kinds.includes("official")) return "documented";
  if (kinds.includes("community")) return "reported";
  return "unverified";
}

const KEY = /oauth|redirect|callback|client.?id|client.?secret|scope|review|verif|approv|submi|publish|production|test user|limit|token|expir|refresh|pkce|consent|business days|weeks|months|hours|backlog|queue|manifest|\bcli\b|dynamic client|registration|restricted|sensitive|security assessment|\bcasa\b|unlisted|partner|marketplace|sandbox|register|create|plan|privacy|localhost|https/gi;

/** How long a review takes and how many users fit before it. These are why people open a guide, so a long page must never lose them. */
const LENGTH = "(?:\\d+|two|three|four|five|six|seven|eight|ten|twelve)\\+?(?:\\s*(?:-|–|to)\\s*\\d+)?[\\s-]+(?:(?:full|calendar|business|working)\\s+)?(?:hours?|days?|weeks?|months?)\\b";
const DECIDE = "\\b(?:reviews?|reviewed|reviewing|approv\\w+|decision|verification|submissions?)\\b";
export const REVIEW_TIME = new RegExp(`${DECIDE}[^.\\n]{0,160}\\b${LENGTH}|\\b${LENGTH}[^.\\n]{0,100}${DECIDE}`, "i");
export const USER_CAP = /\b(?:up to|maximum(?: of)?|limited to|only|at most)\s+(?:\d[\d,]*|two|three|five|ten)\s+(?:(?!apps?\b)[\w-]+\s+){0,3}(?:users?|accounts?|athletes?|testers?|workspaces?)\b/i;

/** Keep the passages about OAuth setup so long pages fit in the prompt. */
export function condense(text: string, budget = 8000) {
  const clean = text.replace(/!\[[^\]]*\]\([^)]*\)/g, "").replace(/\]\((https?:[^)\s]{120,})[^)]*\)/g, "]").replace(/\n{3,}/g, "\n\n");
  if (clean.length <= budget) return clean;
  const parts = clean.split(/\n\n+/).flatMap((p) => (p.length > 1500 ? p.match(/[\s\S]{1,1500}(?:\s|$)/g) || [p] : [p]));
  const ranked = parts
    .map((p, i) => ({ i, p, s: ((p.match(KEY) || []).length + (i < 3 ? 2 : 0)) / Math.sqrt(p.length + 80) + (REVIEW_TIME.test(p) || USER_CAP.test(p) ? 1 : 0) }))
    .sort((a, b) => b.s - a.s);
  let n = 0;
  const keep = ranked.filter((r) => (n + r.p.length <= budget ? ((n += r.p.length), true) : false)).sort((a, b) => a.i - b.i);
  return keep.map((k, j) => (j && k.i !== keep[j - 1].i + 1 ? "[…]\n" : "") + k.p).join("\n\n");
}
