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

type Node = { path: string; text: string; evidence: Evidence[]; set: (text: string | null, ev: Evidence[]) => void };

/** Every place in a guide that carries evidence, in one flat list. */
export function claims(d: Draft): Node[] {
  const out: Node[] = [];
  const add = (path: string, o: { text: string; evidence: Evidence[] } | null | undefined) => {
    if (o) out.push({ path, text: o.text, evidence: o.evidence, set: (t, ev) => { if (t) o.text = t; o.evidence = ev; } });
  };
  add("needOwnApp", d.needOwnApp);
  add("wait.documented", d.wait.documented);
  add("wait.reported", d.wait.reported);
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

const KEY = /oauth|redirect|callback|client.?id|client.?secret|scope|review|verif|approv|submi|publish|production|test user|limit|token|expir|refresh|pkce|consent|business days|weeks|partner|marketplace|sandbox|register|create|plan|privacy|localhost|https/gi;

/** Keep the passages about OAuth setup so long pages fit in the prompt. */
export function condense(text: string, budget = 8000) {
  const clean = text.replace(/!\[[^\]]*\]\([^)]*\)/g, "").replace(/\]\((https?:[^)\s]{120,})[^)]*\)/g, "]").replace(/\n{3,}/g, "\n\n");
  if (clean.length <= budget) return clean;
  const parts = clean.split(/\n\n+/).flatMap((p) => (p.length > 1500 ? p.match(/[\s\S]{1,1500}(?:\s|$)/g) || [p] : [p]));
  const ranked = parts
    .map((p, i) => ({ i, p, s: ((p.match(KEY) || []).length + (i < 3 ? 2 : 0)) / Math.sqrt(p.length + 80) }))
    .sort((a, b) => b.s - a.s);
  let n = 0;
  const keep = ranked.filter((r) => (n + r.p.length <= budget ? ((n += r.p.length), true) : false)).sort((a, b) => a.i - b.i);
  return keep.map((k, j) => (j && k.i !== keep[j - 1].i + 1 ? "[…]\n" : "") + k.p).join("\n\n");
}
