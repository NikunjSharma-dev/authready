import { toolkit } from "../lib/composio";
import { LABEL, LEVEL, mins, OWNER, waitNote, waitRows, waitText } from "../lib/format";
import type { Guide, Label } from "../lib/schema";
import type { Answer } from "../lib/unstick";
import { BASE } from "./api";
import { amber, block, blue, bold, dim, fg, green, grey, indent, io, on, pad, red, size, under, violet, wrap, HEX, type Style } from "./term";

const TAG: Record<Label, Style> = { tested: green, documented: blue, reported: violet, unverified: red };
const label = (g: Pick<Guide, "labels">, path: string) => { const l = g.labels[path]; return l ? TAG[l](LABEL[l].toLowerCase()) : ""; };
const tone: Record<string, Style> = { agent: blue, together: blue, you: bold, provider: amber };
export const url = (g: { slug: string }) => `${BASE}/g/${g.slug}`;
const waits = (g: Guide) => g.wait.kind === "review" || g.wait.kind === "partner";
const heading = (s: string) => ["", bold(s), ""];

/** Text with its evidence label on the end, wrapped to the window. */
function claim(g: Guide, text: string, path: string, w: number, mark = "") {
  const lines = wrap(text, w - size(mark)), tag = label(g, path);
  const last = lines.length - 1;
  if (tag) { if (size(lines[last]) + size(tag) + 2 <= w - size(mark)) lines[last] += `  ${tag}`; else lines.push(tag); }
  return lines.map((l, i) => (i ? " ".repeat(size(mark)) : mark) + l);
}
/** Coloured blocks side by side that grow from the left as p goes from 0 to 1. */
type Part = { text: string; short?: string; grow: number; style: Style; edge?: string };
function bar(parts: Part[], w: number, p: number, face: "text" | "▄" = "text") {
  const total = parts.reduce((n, x) => n + x.grow, 0), room = w - parts.length + 1, need = parts.map((x) => Math.min(size(x.text) + 2, Math.floor(room / parts.length)));
  const free = room - need.reduce((a, b) => a + b, 0);
  const widths = need.map((n, i) => n + Math.max(0, Math.floor((free * parts[i].grow) / total)));
  widths[widths.length - 1] += room - widths.reduce((a, b) => a + b, 0);
  let left = Math.round(w * p), s = "";
  parts.forEach((x, i) => {
    const n = Math.max(0, Math.min(widths[i], left)); left -= widths[i] + 1;
    const words = size(x.text) > widths[i] - 2 && x.short ? x.short : x.text, t = size(words) > widths[i] - 2 ? `${words.slice(0, Math.max(0, widths[i] - 3))}…` : words;
    if (face !== "text") { s += fg(x.edge!)(face.repeat(n)) + (i < parts.length - 1 && left >= -1 ? " " : ""); return; }
    s += x.style(pad(` ${t}`, widths[i]).slice(0, n)) + (i < parts.length - 1 && left >= -1 ? " " : "");
  });
  return s;
}

function verdict(g: Guide, w: number) {
  const work = g.steps.filter((s) => s.owner !== "provider"), help = work.filter((s) => s.owner !== "you").length;
  const cells: [string, string, string, Style][] = [
    ["GETTING APPROVED", LEVEL[g.difficulty.launch], `${LEVEL[g.difficulty.testing]} to test`, bold],
    ["YOUR WORK", mins(g.handsOn.minMinutes, g.handsOn.maxMinutes), g.fieldTest ? `${g.fieldTest.minutes} min in a real run` : "our estimate", bold],
    ["WAITING", waitText(g.wait), g.wait.kind === "none" ? "no review found" : waits(g) ? "before full launch" : "no clear answer", waits(g) ? (s) => bold(amber(s)) : bold],
    ["AGENT CAN HELP", `${help} of ${work.length} steps`, `${work.filter((s) => s.owner === "agent").length} on its own`, bold],
  ];
  if (w < 84) return cells.map(([a, b, c, st]) => `${grey(pad(a, 18))}${st(b)}${w > 58 ? `  ${dim(c)}` : ""}`);
  const cw = Math.floor((w - 5) / 4), line = (l: string, m: string, r: string) => grey(l + Array(4).fill("─".repeat(cw)).join(m) + r);
  const row = (f: (c: (typeof cells)[number]) => string) => grey("│") + cells.map((c) => pad(` ${f(c)}`, cw)).join(grey("│")) + grey("│");
  return [line("┌", "┬", "┐"), row((c) => grey(c[0])), row((c) => c[3](c[1])), row((c) => dim(c[2])), line("└", "┴", "┘")];
}
function track(g: Guide, w: number, p: number) {
  const parts = g.steps.map((s, i) => ({ text: s.owner === "provider" ? "wait" : String(i + 1), grow: s.owner === "provider" ? 5 : Math.min(4, 1 + s.minutes / 40), style: block[s.owner], edge: { agent: HEX.deep, together: HEX.pale, you: HEX.white, provider: HEX.amber }[s.owner] }));
  const key = ([["agent", "Agent"], ["together", "Agent + you"], ["you", "You"], ["provider", "Waiting"]] as const).filter(([o]) => g.steps.some((s) => s.owner === o)).map(([o, n]) => `${block[o]("  ")} ${n}`).join(w < 50 ? " " : "   ");
  // A half block above makes the bar one and a half rows tall. One below leaves a seam in some terminals.
  return io.depth ? [bar(parts, w, p, "▄"), bar(parts, w, p), "", key] : [bar(parts, w, p), "", key];
}
export function lanes(g: Guide, w: number, p: number) {
  const k = toolkit(g);
  if (!k) return [];
  const managed = g.composio.status === "managed", late = waits(g), t = waitText(g.wait), off: Style = (s) => dim(s), lw = w - 13;
  const blueBlock = on(HEX.deep, "#ffffff"), review = /^\D*\d/.test(t) ? `${t} of review` : "Review, time not published";
  const users = managed ? [{ text: "Connect today on Composio's app", short: "On Composio's app", grow: late ? 6 : 2, style: blueBlock }, { text: "Reconnect once", short: "Your app", grow: 2, style: block.you }]
    : [{ text: "Not yet", grow: 2, style: off }, ...(late ? [{ text: "Limited until approved", short: "Limited", grow: 4, style: off }] : []), { text: "Connect to your app", short: "Connect", grow: 2, style: block.you }];
  const app = [{ text: mins(g.handsOn.minMinutes, g.handsOn.maxMinutes), grow: 2, style: block.you }, ...(late ? [{ text: review, short: /\d/.test(t) ? t : "Review", grow: 4, style: block.provider }] : []), { text: "Live, your name", short: "Live", grow: 2, style: off }];
  return [bold(managed ? late ? "Ship today. Switch when you're approved." : "Ship today on Composio's app." : "App ready? Plug it into Composio."), "", grey(pad("YOUR USERS", 13)) + bar(users, lw, p), "", grey(pad("YOUR APP", 13)) + bar(app, lw, p)];
}

/** The part that fits on one screen: how hard, how long, what first. */
export function overview(g: Guide, p = 1): string[] {
  const w = io.width - 4;
  const head = [bold(`${g.app.name} OAuth app`), ...wrap(g.headline, Math.min(w, 88)), "", ...verdict(g, w), "", ...track(g, w, p), "", `${on(HEX.deep, "#ffffff")(" START HERE ")} ${wrap(g.startHere, w - 13).join(`\n${" ".repeat(13)}`)}`].flatMap((l) => l.split("\n"));
  const l = lanes(g, w, p);
  return ["", ...indent([...head, ...(l.length ? ["", ...l] : [])]), ""];
}
/** The same, without the name, cut to the rows that are free. The least important part goes first. */
export function glance(g: Guide, p: number, rows: number): string[] {
  const w = io.width - 4, l = lanes(g, w, p), start = wrap(g.startHere, w - 13);
  const parts = [wrap(g.headline, Math.min(w, 88)), verdict(g, w), track(g, w, p), start.map((x, i) => (i ? " ".repeat(13) : `${on(HEX.deep, "#ffffff")(" START HERE ")} `) + x), l];
  let left = rows;
  const keep = new Set<number>();
  for (const i of [1, 0, 2, 3, 4]) if (parts[i].length && parts[i].length + 1 <= left) { keep.add(i); left -= parts[i].length + 1; }
  return indent(parts.flatMap((x, i) => (keep.has(i) ? ["", ...x] : [])));
}
export function stepBody(g: Guide, i: number, airy = false) {
  const s = g.steps[i], w = Math.min(io.width - 8, 92), who = `${tone[s.owner](OWNER[s.owner])}${s.minutes ? dim(`, about ${s.minutes} min`) : ""}`;
  const gap = airy ? [""] : [];
  return [who, ...gap, ...claim(g, s.detail, `steps.${i}`, w), ...(s.values.length ? gap : []), ...s.values.flatMap((v) => [grey(v.label), blue(v.value)])];
}
export function stepList(g: Guide) {
  const w = io.width - 4;
  return indent([...heading("Steps"), ...g.steps.flatMap((s, i) => {
    const mark = `${tone[s.owner](String(i + 1).padStart(2))}  `;
    return [...wrap(s.title, w - 4).map((t, n) => (n ? "    " : mark) + bold(t)), ...indent(stepBody(g, i), 4), ""];
  })]);
}
/** Everything besides the steps, one topic each. */
export function sections(g: Guide): { title: string; lines: string[] }[] {
  const w = Math.min(io.width - 4, 96), dot = `${grey("·")} `, rows = waitRows(g.wait);
  const list = (title: string, name: "prerequisites" | "approvalChecklist" | "gotchas") => ({ title, lines: g[name].flatMap((c, i) => claim(g, c.text, `${name}.${i}`, w, dot)) });
  return [
    { title: "What works before approval", lines: claim(g, g.beforeApproval.text, "beforeApproval", w) },
    { title: "How long approval takes", lines: rows.length ? [...rows.flatMap((r) => claim(g, `${r.who}: ${r.c.text}`, r.path, w, dot)), ...(waitNote(g) ? wrap(waitNote(g), w).map(dim) : [])] : [] },
    { title: "Your scopes decide the path", lines: g.scopeTiers.flatMap((t, i) => [...(i ? [""] : []), bold(t.tier), ...wrap(t.lets, w), ...t.scopes.map((s) => blue(s)), ...claim(g, t.needs, `scopeTiers.${i}`, w)]) },
    list("Have these ready", "prerequisites"), list("What reviewers ask for", "approvalChecklist"), list("Watch out for", "gotchas"),
    { title: "If you get stuck", lines: g.blockers.flatMap((b, i) => [...(i ? [""] : []), ...wrap(b.symptom, w).map((l) => red(l)), ...claim(g, b.fix, `blockers.${i}`, w)]) },
    { title: "What we could not confirm", lines: g.unknowns.flatMap((u) => [...wrap(u.question, w - 2).map((l, i) => (i ? "  " : dot) + l), ...wrap(u.howToFindOut, w - 2).map((l) => `  ${dim(l)}`)]) },
  ].filter((s) => s.lines.length);
}
export const details = (g: Guide) => indent([...sections(g).flatMap((s) => [...heading(s.title), ...s.lines]), ""]);
export function next(g: Guide) {
  const row = (a: string, b: string) => (io.width < 90 ? [blue(`authready ${a}`), ...wrap(b, io.width - 6).map((l) => `  ${dim(l)}`)] : [`${blue(pad(`authready ${a}`, 40))} ${dim(b)}`]);
  return indent([...row(`steps ${g.slug}`, "one step at a time, with your progress saved"), ...row(`guide ${g.slug} --full`, "every section, with evidence labels"), ...row(`prep ${g.slug}`, "config and code to copy"), ...row(`stuck ${g.slug} "the error"`, "find the fix for an error or rejection"), "", dim(`Sources and full guide: `) + under(url(g)), ""]);
}

/** A short plain summary for agents: the decision, the order of work, and where a person is needed. */
export function brief(g: Guide) {
  const l = (p: string) => `[${g.labels[p] || "unverified"}]`, k = toolkit(g);
  const last = g.wait.kind === "none" ? "None" : `${waitText(g.wait)}${waitNote(g) ? `. ${waitNote(g)}` : ""}`;
  return [`# ${g.app.name} OAuth app`, "", g.headline, "",
    `- Difficulty: ${LEVEL[g.difficulty.testing]} to test, ${LEVEL[g.difficulty.launch]} to launch (our rating)`, `- Hands-on work: ${mins(g.handsOn.minMinutes, g.handsOn.maxMinutes)} (our estimate)`, `- Approval wait: ${last}`,
    `- Before approval: ${g.beforeApproval.text} ${l("beforeApproval")}`, ...(g.consoleUrl ? [`- Create the app at: ${g.consoleUrl}`] : []),
    `- Composio: ${k ? `toolkit "${k.slug}", ${g.composio.status === "managed" ? `has a shared OAuth app, so users can connect today${g.wait.kind === "review" || g.wait.kind === "partner" ? " while your own app is in review" : ". Build your own for your name, other scopes or your own rate limits"}` : "no shared OAuth app, bring your own"}` : "not in its OAuth catalogue"}`,
    "", `Start here: ${g.startHere}`, "", "Steps:", ...g.steps.map((s, i) => `${i + 1}. [${OWNER[s.owner]}] ${s.title}. ${s.detail} ${l(`steps.${i}`)}`),
    ...(g.gotchas.length ? ["", "Watch out for:", ...g.gotchas.map((c, i) => `- ${c.text} ${l(`gotchas.${i}`)}`)] : []),
    "", "Stop and ask the person at every sign-in, payment, legal term, identity check and final submission. Never print a client secret.",
    `Next: authready prep ${g.slug} (config and code), authready guide ${g.slug} --md (full guide with sources)`, `Source: ${url(g)}`].join("\n");
}

export function answer(a: Answer, name: string) {
  const w = Math.min(io.width - 4, 96), g = { labels: { ...(a.labels.cause ? { cause: a.labels.cause } : {}), ...Object.fromEntries(a.labels.steps.flatMap((l, i) => (l ? [[`s${i}`, l]] : []))) } } as Guide;
  const used = new Set([...a.cause.evidence, ...a.steps.flatMap((s) => s.evidence)].map((e) => e.source));
  return indent([...heading(`Likely cause, ${name}`), ...claim(g, a.cause.text, "cause", w), ...heading("What to do"), ...a.steps.flatMap((s, i) => claim(g, s.text + (a.labels.steps[i] ? "" : " (general advice, no source)"), `s${i}`, w, `${blue(String(i + 1))}  `)),
    ...(a.reply ? [...heading("Draft reply to the reviewer"), dim("Fill in the brackets and check that every statement is true."), "", ...wrap(a.reply, w)] : []), ...heading("If that fails"), ...wrap(a.ifThatFails, w),
    ...(used.size ? [...heading("Sources"), ...a.sources.filter((s) => used.has(s.id)).map((s) => under(s.url))] : []), ""]);
}
