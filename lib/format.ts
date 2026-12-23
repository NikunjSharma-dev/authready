import { COMPOSIO_CALLBACK, connectTs, FORWARD_URL, forwardRoute, handoffNotes, LINKS, needsOwnCallback, toolkit } from "./composio";
import { authConfig, ROUTE } from "./prepare";
import type { Draft, Guide, Label } from "./schema";
import { daysIn, longestReport } from "./wait";
import { callback, NOBODY } from "./yours";

export const LEVEL = ["", "Very easy", "Easy", "Moderate", "Hard", "Gated"];
export const OWNER = { agent: "Agent", together: "Agent + you", you: "You", provider: "Provider" } as const;
export const LABEL: Record<Label, string> = { tested: "Tested", documented: "Documented", reported: "Reported", unverified: "Unverified" };

const num = (n: number) => String(Math.round(n * 10) / 10);
export function mins(a: number, b: number) {
  const [lo, hi] = a <= b ? [a, b] : [b, a];
  if (hi < 90) return lo === hi ? `${lo} min` : `${lo}–${hi} min`;
  const h = (m: number) => num(Math.round(m / 30) / 2);
  return h(lo) === h(hi) ? `${h(hi)} hours` : `${h(lo)}–${h(hi)} hours`;
}
export function waitText(w?: Partial<Draft["wait"]>): string {
  if (!w?.kind) return "…";
  if (w.kind === "none") return "None";
  if (w.kind === "unknown") return "Unclear";
  if (w.maxDays == null) return w.minDays ? waitText({ kind: w.kind, minDays: w.minDays, maxDays: w.minDays }).replace(/^(\d+)/, "$1+") : [w.documented, w.notice].some((c) => c && daysIn(c.text).length) ? "No fixed time" : "Not published";
  const lo = w.minDays ?? w.maxDays, hi = w.maxDays;
  const cap = w.minDays == null ? "Up to " : "";
  if (hi < 1) return "Under a day";
  const range = (a: number, b: number, u: string) => (num(a) === num(b) ? `${num(b)} ${u}${b === 1 ? "" : "s"}` : `${num(a)}–${num(b)} ${u}s`);
  if (hi <= 14) return cap + range(Math.max(lo, 1), hi, "day");
  if (hi <= 90) return cap + range(Math.max(1, Math.round(lo / 7)), Math.round(hi / 7), "week");
  return cap + range(Math.max(1, Math.round(lo / 30)), Math.round(hi / 30), "month");
}
/** One line under the main number, so a provider's promise is never shown without what developers saw. */
export function waitNote(g: { wait: Draft["wait"] }) {
  const long = longestReport(g.wait), out: string[] = [];
  if (g.wait.minDays != null || g.wait.maxDays != null) out.push(g.wait.documented ? "From the provider's docs." : "From a provider notice, not its docs.");
  if (long) out.push(`Longest wait a developer reported: ${waitText({ kind: "review", minDays: long, maxDays: long })}.`);
  return out.join(" ");
}
export const waitRows = (w: Draft["wait"]) => [
  ...(w.documented ? [{ who: "Provider's docs", path: "wait.documented", c: w.documented }] : []),
  ...(w.notice ? [{ who: "Provider's notice", path: "wait.notice", c: w.notice }] : []),
  ...w.reports.map((c, i) => ({ who: `A developer${c.when ? `, ${c.when}` : ", undated"}`, path: `wait.reports.${i}`, c })),
];
export const BIAS = "Developer reports skew slow. People rarely post when a review goes well.";

export const composioLine = (g: Pick<Guide, "composio">) =>
  g.composio.status === "managed"
    ? "Composio already runs a shared OAuth app for this one, so you can connect users today without registering anything. Follow this guide when you want your own name on the consent screen, other scopes or your own rate limits."
    : g.composio.status === "own"
      ? "Composio lists this app but does not supply an OAuth app for it. You bring your own, which is what this guide covers."
      : "This app is not in Composio's OAuth catalogue, so you would register your own OAuth app and manage the connection yourself.";

/** What live metadata says. "No" is only written where we looked and the metadata was silent. */
function protocolLines(g: Guide) {
  const m = g.discoveredMeta, none = (s: string) => (m?.checkedAt ? s : "not checked for this guide");
  const rows: [string, string | undefined][] = [
    ["Route", g.automation.route],
    ["Authorize URL", m?.authorizeUrl], ["Token URL", m?.tokenUrl], ["PKCE", m?.pkceMethods?.join(", ")], ["Some scopes in the metadata", m?.scopesSupported?.join(", ")],
    ["Protected resource metadata (RFC 9728)", m?.protectedResourceUrl || none("not found")],
    ["Client ID Metadata Documents (CIMD)", m?.cimdSupported ? "advertised" : none("not advertised for the main API")],
    ["Dynamic client registration (RFC 7591)", m?.registrationEndpoint || none("not advertised for the main API")],
    ["MCP server only, CIMD", m?.mcpCimdSupported && !m.cimdSupported ? "advertised" : undefined], ["MCP server only, client registration", m?.mcpRegistrationEndpoint === m?.registrationEndpoint ? undefined : m?.mcpRegistrationEndpoint],
  ];
  return rows.filter(([, v]) => v).map(([k, v]) => `- ${k}: ${v}`).join("\n");
}

/** The same handoff the guide page shows, for agents that read the Markdown. */
function composioPart(g: Guide) {
  const k = toolkit(g);
  if (!k) return "";
  const own = needsOwnCallback(g);
  return `${g.composio.status === "managed" ? `Launch on Composio's managed app now, put your own app through review, then switch. Guide: ${LINKS.move}\n\n` : ""}- Toolkit: \`${k.slug}\` (${k.page})\n- Callback to register: ${own ? `${FORWARD_URL}, forwarding to ${COMPOSIO_CALLBACK}` : COMPOSIO_CALLBACK}\n- Dashboard: ${LINKS.dashboard}\n${k.guide ? `- Composio's own setup guide: ${k.guide}\n` : ""}${handoffNotes(g).map((n) => `- ${n}`).join("\n")}\n\nThis follows ${LINKS.code}. AuthReady has not run it.\n\n${"```"}ts\n${connectTs(k, g.app.name, own ? FORWARD_URL : COMPOSIO_CALLBACK)}\n${"```"}${own ? `\n\n${"```"}ts\n${forwardRoute}\n${"```"}` : ""}`;
}

/** The stable JSON form of a guide. Change schemaVersion if a field is renamed or removed. */
export function toContract(g: Guide) {
  const { slug, app, composio, origin, createdAt, headline, startHere, needOwnApp, difficulty, handsOn, wait, scopeTiers, beforeApproval, consoleUrl, prerequisites, steps, approvalChecklist, gotchas, blockers, unknowns, tests, sources, labels, checkLog } = g;
  const k = toolkit(g);
  return {
    schemaVersion: "1.1", slug, app,
    composio: { ...composio, ...(k ? { toolkitSlug: k.slug, toolkitUrl: k.page, setupGuideUrl: k.guide ?? null, callbackUrl: COMPOSIO_CALLBACK, callbackOnOwnDomainForReview: needsOwnCallback(g), authConfig: { type: "use_custom_auth", authScheme: "OAUTH2" } } : {}) }, origin, createdAt, ...(g.fieldTest ? { fieldTest: g.fieldTest } : {}),
    protocol: { route: g.automation.route, mechanism: g.automation.summary.text, docUrl: g.automation.docUrl, starterScopes: g.automation.starterScopes, scopeSeparator: g.automation.scopeSeparator ?? " ", discoveredMeta: g.discoveredMeta ?? null },
    headline, startHere, needOwnApp, difficulty, handsOn, wait, scopeTiers, beforeApproval, consoleUrl, prerequisites, steps, approvalChecklist, gotchas, blockers, unknowns, tests, sources, labels, checkLog,
  };
}

export function toMarkdown(g: Guide, url: string) {
  const src = new Map(g.sources.map((s) => [s.id, s]));
  const cite = (path: string, ev: { source: string }[]) => {
    const links = [...new Set(ev.map((e) => e.source))].map((id) => src.get(id)).filter(Boolean).map((s) => `[${s!.id}](${s!.url})`);
    return ` _(${LABEL[g.labels[path] || "unverified"].toLowerCase()}${links.length ? ": " + links.join(", ") : ""})_`;
  };
  const list = (key: "prerequisites" | "approvalChecklist" | "gotchas") => g[key].map((c, i) => `- ${c.text}${cite(`${key}.${i}`, c.evidence)}`).join("\n");
  const part = (h: string, body: string) => (body.trim() ? `\n## ${h}\n\n${body}\n` : "");
  return `# ${g.app.name}: OAuth app setup and approval

${g.headline}

- Guide: ${url}
- Researched: ${g.createdAt.slice(0, 10)}
- Difficulty: ${LEVEL[g.difficulty.testing]} to test, ${LEVEL[g.difficulty.launch]} to launch (our rating)
- Hands-on work: ${mins(g.handsOn.minMinutes, g.handsOn.maxMinutes)} ${g.fieldTest ? `(estimate). Measured in a real run: ${g.fieldTest.minutes} min, ${g.fieldTest.stoppedAt}` : "(our estimate, not timed)"}
- Waiting for approval: ${waitText(g.wait)}${waitNote(g) ? `. ${waitNote(g)}` : ""}
- Creating the app: ${ROUTE[g.automation.route]}
${g.consoleUrl ? `- Create the app at: ${g.consoleUrl}\n` : ""}
**Start here:** ${g.startHere}

> Agents: stop and ask the person at every sign-in, payment, legal term, identity check and final submission. Never print a client secret. Re-check anything marked unverified.
${part("Do you need your own app?", `${g.needOwnApp.text}${cite("needOwnApp", g.needOwnApp.evidence)}\n\n${composioLine(g)}`)}${part("Before approval", g.beforeApproval.text + cite("beforeApproval", g.beforeApproval.evidence))}${part("Waiting time", [...waitRows(g.wait).map((r) => `- ${r.who}: ${r.c.text}${cite(r.path, r.c.evidence)}`), g.wait.reports.length ? `\n${BIAS}` : ""].join("\n"))}${part("Your scopes decide the path", g.scopeTiers.map((t, i) => `- **${t.tier}**: ${t.lets}.${t.scopes.length ? ` Scopes: ${t.scopes.map((x) => `\`${x}\``).join(", ")}.` : ""} ${t.needs}${cite(`scopeTiers.${i}`, t.evidence)}`).join("\n"))}${part("What can be automated", `${g.automation.summary.text}${g.automation.route === "console_only" ? "" : cite("automation", g.automation.summary.evidence)}${g.automation.docUrl ? ` See ${g.automation.docUrl}` : ""}`)}${part("Protocol", protocolLines(g))}${part("Server auth config", `${"```"}env\n${authConfig(g, { name: "My agent", redirect: callback(g, NOBODY), scopes: g.automation.starterScopes }).env}\n${"```"}`)}${part("Connect it to Composio", composioPart(g))}${part("Have ready", list("prerequisites"))}${part("Steps", g.steps.map((s, i) => `### ${i + 1}. ${s.title}\n\n**${OWNER[s.owner]}**${s.minutes ? `, about ${s.minutes} min` : ""}. ${s.ownerWhy}\n\n${s.detail}${cite(`steps.${i}`, s.evidence)}\n${s.values.map((v) => `\n- ${v.label}: \`${v.value}\``).join("")}${s.agentPrompt ? `\n\nPrompt for a coding agent:\n\n> ${s.agentPrompt.replace(/\n/g, "\n> ")}` : ""}`).join("\n\n"))}${part("What reviewers ask for", list("approvalChecklist"))}${part("Watch out for", list("gotchas"))}${part("If you get stuck", g.blockers.map((b, i) => `- **${b.symptom}** ${b.fix}${cite(`blockers.${i}`, b.evidence)}`).join("\n"))}${g.fieldTest ? part(`Real setup run, ${g.fieldTest.date}`, [`${g.fieldTest.minutes} minutes, ${g.fieldTest.stoppedAt}. Our estimate was ${g.fieldTest.estimate}.`, ...g.fieldTest.worked.map((x) => `- Worked: ${x}`), ...g.fieldTest.wrong.map((x) => `- Wrong in our guide: ${x.found} Fixed: ${x.fixed}`)].join("\n")) : ""}${part("Still unknown", g.unknowns.map((u) => `- ${u.question} ${u.howToFindOut}`).join("\n"))}${part("What the agent tested", g.tests.map((t) => `- ${t.id} ${t.name}: ${t.result}`).join("\n"))}${part("Sources", g.sources.filter((s) => s.kind !== "test").map((s) => `- ${s.id} (${s.kind}) [${s.title.replace(/[[\]]/g, "")}](${s.url}), read ${s.fetchedAt}`).join("\n"))}`;
}
