import type { Draft, Guide, LogEntry } from "./schema";
import { REVIEW_TIME, USER_CAP, type Loaded } from "./evidence";

/**
 * Only a review that stands between your OAuth app and other people's accounts is OAuth approval.
 * Reviews of extensions, plugins or a directory listing look the same to a model, and gave Airtable a false 4 to 8 week wait.
 */
type Page = Pick<Loaded, "title" | "url" | "kind" | "text">;
const EXTENSION = /\b(extensions?|plug-?ins?|add-?ons?|widgets?|themes?)\b/i;
const LISTING = /\blistings?\b/i;
const words = (p: { title: string; url: string }) => { let path = p.url; try { path = decodeURIComponent(new URL(p.url).pathname); } catch {} return `${p.title} ${path}`.replace(/[-_/.]+/g, " "); };

/** A page about building something other than an OAuth app. */
export const otherProduct = (p: { title: string; url: string }) => EXTENSION.test(words(p)) && !/\boauth\b/i.test(words(p));

const NOT_YET = "(?:unlisted|unpublished|unapproved|unverified|uncertified|non-?marketplace|not (?:yet )?(?:been )?(?:listed|approved|published|reviewed|verified|certified)|(?:until|unless|before|once|after|without)\\b[^.\\n]{0,60}\\b(?:listed|approved|published|reviewed|verified|certified|approval|review|certification))";
const HELD = "(?:limit(?:s|ed)?|cap(?:ped|s)?|maximum|up to \\d|cannot|can(?:'|’)t|(?:other|any|all|external) (?:users?|accounts?|companies|company|customers?|workspaces?|organi[sz]ations?))";
const GATE = new RegExp(`\\b${NOT_YET}\\b[^.\\n]{0,160}\\b${HELD}\\b|\\b${HELD}\\b[^.\\n]{0,160}\\b${NOT_YET}\\b`, "i");
/** The provider says that an app without the listing or review is held back, as Slack and Xero do. */
export const listingIsGate = (pages: Page[]) => pages.some((p) => p.kind === "official" && !otherProduct(p) && GATE.test(p.text));

/** Official sentences a small model tends to overlook. */
function official(pages: Page[], want: (quote: string) => boolean) {
  const out: { source: string; quote: string }[] = [];
  for (const p of pages as Loaded[]) {
    if (p.kind !== "official" || otherProduct(p) || /\bmcp\b/i.test(words(p))) continue;
    let n = 0;
    for (const raw of p.text.replace(/\[([^\]]*)\]\([^)]*\)/g, "$1").replace(/[*`]+/g, "").split(/(?<=[.!?])\s+|\n{2,}|\n(?=[#>|*-])/)) {
      const quote = raw.replace(/^[\s#>|*-]+/, "").replace(/\s+/g, " ").trim(), len = quote.split(" ").length;
      if (len >= 7 && len <= 50 && n < 2 && want(quote)) { out.push({ source: p.id, quote }); n++; }
    }
  }
  return out.slice(0, 6);
}
export const gateLines = (pages: Page[]) => official(pages, (q) => GATE.test(q));
/** What the docs say must be true before other people can connect, such as Airtable's privacy policy rule. */
export const shareLines = (pages: Page[]) => official(pages, (q) => /\b(other|external) (users?|customers?|accounts?|companies)\b/i.test(q) && /\b(authori[sz]e|connect|install)\b/i.test(q) && /\b(oauth|integration|app|application|client)\b/i.test(q) && !GATE.test(q));

/** The provider's own number for a review, or for the users allowed before one. */
export const numberLines = (pages: Page[]) => official(pages, (q) => REVIEW_TIME.test(q) || USER_CAP.test(q));

/** "None" next to a limit on unreviewed apps is a contradiction, so show the choice instead. */
const CAPPED = /\b(uncertified|unlisted|unapproved|unverified|unreviewed|non-?marketplace)\b[^.]{0,80}\b(apps?|integrations?|clients?)\b/i;
const OTHERS = /\b(other|any|all|external|unlimited|multiple|every)\s+(?:number of\s+)?(?:\w+\s+)?(users?|customers?|accounts?|people|workspaces?|organi[sz]ations?|compan(?:y|ies))\b/i;
const FREE = /\b(no|without|not? (?:need|require)\w*|never)\b[^.]{0,40}\b(approval|review|verification)\b/i;
/** "No wait" is the answer a developer will plan around, so it needs a checked quote about other customers. Your own account connecting proves nothing. */
export function doubtNoWait(draft: Draft, app: string, share: { source: string; quote: string }[] = []): LogEntry[] {
  const b = draft.beforeApproval, said = `${b.text} ${b.evidence.map((e) => e.quote).join(" ")}`;
  if (draft.wait.kind !== "none") return [];
  if (CAPPED.test(said) && /\b(limit\w*|maximum|up to|only|cap(ped)?)\b/i.test(said)) {
    draft.wait.kind = "review";
    draft.difficulty.launch = Math.max(draft.difficulty.launch, 3);
    return [{ kind: "corrected", before: "No approval wait.", after: "Review, time not published.", why: "The provider limits apps that have not been through its review." }];
  }
  // A client ID that is just your own hosted file leaves nothing to review.
  if (draft.automation.route === "cimd" || b.evidence.some((e) => OTHERS.test(e.quote) || FREE.test(e.quote))) return [];
  if (share.length) {
    const was = b.text;
    draft.beforeApproval = { text: `The docs name no review. They say: "${share[0].quote.replace(/[.\s]+$/, "")}."`, evidence: [share[0]] };
    return [{ kind: "corrected", before: was, after: draft.beforeApproval.text, why: "The first version had no quote about other customers. The docs did." }];
  }
  draft.wait.kind = "unknown";
  const sure = /\b(no|without|zero|instant\w*|not? requir\w*)\b[^.]{0,40}\b(review|approval|wait\w*)\b/i;
  draft.difficulty.reasons = draft.difficulty.reasons.filter((r) => !sure.test(r));
  if (sure.test(draft.headline)) draft.headline = `You can create an OAuth app for ${app} yourself. We could not confirm whether ${app} reviews it before other customers connect.`;
  if (!b.evidence.length && sure.test(b.text)) b.text = "We could not confirm what works before approval, or whether approval is needed at all.";
  if (!draft.unknowns.some((u) => /other customers/.test(u.question))) draft.unknowns = [{ question: `Does ${app} review an OAuth app before other customers can connect?`, howToFindOut: "We found no page that says either way. Connect an account from a second company early to find out." }, ...draft.unknowns].slice(0, 5);
  return [{ kind: "corrected", before: "No approval wait.", after: "Unclear.", why: "No quote says that other customers can connect without a review." }];
}

/** Removes other reviews from the wait, the checklist and the steps, and says what is left unknown. */
export function keepOAuthReview(draft: Draft, sources: Loaded[], app: string): LogEntry[] {
  const byId = new Map(sources.map((s) => [s.id, s])), gate = listingIsGate(sources), log: LogEntry[] = [], w = draft.wait;
  const wrong = (c: { evidence: { source: string; quote: string }[] }) =>
    c.evidence.length > 0 && c.evidence.every((e) => { const p = byId.get(e.source); return !!p && (otherProduct(p) || (!gate && (LISTING.test(words(p)) || LISTING.test(e.quote)))); });
  const drop = (before: string) => log.push({ kind: "corrected", before, after: "Removed.", why: "It describes a review of an extension or a directory listing, not of the OAuth app." });
  const keep = <T extends { evidence: { source: string; quote: string }[] }>(list: T[], text: (x: T) => string) => list.filter((x) => { if (!wrong(x)) return true; drop(text(x)); return false; });

  if (w.documented && wrong(w.documented)) { drop(w.documented.text); w.documented = null; }
  if (w.notice && wrong(w.notice)) { drop(w.notice.text); w.notice = null; }
  w.reports = keep(w.reports, (r) => r.text);
  draft.approvalChecklist = keep(draft.approvalChecklist, (c) => c.text);
  const approve = (s: Draft["steps"][number]) => s.phase === "approve";
  draft.steps = draft.steps.filter((s) => { if (!approve(s) || !(wrong(s) || (!gate && LISTING.test(s.title)))) return true; drop(s.title); return false; });
  if (!log.length || (w.kind !== "review" && w.kind !== "partner")) return log;

  // Nothing quoted is left to support a review, so do not claim one. Do not claim there is none either.
  const left = [w.documented, w.notice, ...w.reports, ...draft.approvalChecklist, ...draft.steps.filter(approve)].some((c) => c?.evidence.length);
  if (left) return log;
  w.kind = "unknown";
  w.minDays = w.maxDays = null;
  draft.approvalChecklist = [];
  draft.steps = draft.steps.filter((s) => !approve(s));
  draft.difficulty.launch = Math.min(draft.difficulty.launch, draft.difficulty.testing + 1);
  draft.difficulty.reasons = draft.difficulty.reasons.filter((r) => !/review|listing|marketplace|extension|approv/i.test(r));
  if (/review|listing|marketplace|extension|approv/i.test(draft.headline)) draft.headline = `We found a review for ${app}'s directory or extensions, but none for connecting users through your own OAuth app.`;
  draft.unknowns = [{ question: `Does ${app} review an OAuth app before other customers can connect?`, howToFindOut: "We found a review only for its app directory or extensions. Connect an account from a second company early to find out." }, ...draft.unknowns].slice(0, 5);
  return log;
}

/** True when a new run is clearly thinner than the guide it would replace. */
export function weaker(next: Pick<Guide, "steps" | "labels">, before: Pick<Guide, "steps" | "labels">) {
  const backed = (g: Pick<Guide, "labels">) => Object.values(g.labels).filter((l) => l === "documented" || l === "tested").length;
  return backed(next) < backed(before) * 0.7 || next.steps.length < before.steps.length * 0.6;
}
