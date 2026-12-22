import type { Draft, Guide, Label } from "./schema";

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
export function waitText(w?: Partial<Draft["wait"]>) {
  if (!w?.kind) return "…";
  if (w.kind === "none") return "None";
  if (w.kind === "unknown") return "Unclear";
  if (w.maxDays == null) return "Not published";
  const lo = w.minDays ?? w.maxDays, hi = w.maxDays;
  const cap = w.minDays == null ? "Up to " : "";
  if (hi < 1) return "Under a day";
  const range = (a: number, b: number, u: string) => (num(a) === num(b) ? `${num(b)} ${u}${b === 1 ? "" : "s"}` : `${num(a)}–${num(b)} ${u}s`);
  if (hi <= 14) return cap + range(Math.max(lo, 1), hi, "day");
  if (hi <= 90) return cap + range(Math.max(1, Math.round(lo / 7)), Math.round(hi / 7), "week");
  return cap + range(Math.max(1, Math.round(lo / 30)), Math.round(hi / 30), "month");
}
export const composioLine = (g: Pick<Guide, "composio">) =>
  g.composio.status === "managed"
    ? "Composio already runs a shared OAuth app for this one, so you can connect users today without registering anything. Follow this guide when you want your own name on the consent screen, other scopes or your own rate limits."
    : g.composio.status === "own"
      ? "Composio lists this app but does not supply an OAuth app for it. You bring your own, which is what this guide covers."
      : "This app is not in Composio's OAuth catalogue, so you would register your own OAuth app and manage the connection yourself.";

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
- Hands-on work: ${mins(g.handsOn.minMinutes, g.handsOn.maxMinutes)} (our estimate)
- Waiting for approval: ${waitText(g.wait)}${g.wait.maxDays != null && !g.labels["wait.documented"] ? " (developer reports only, not official)" : ""}
${g.consoleUrl ? `- Create the app at: ${g.consoleUrl}\n` : ""}
**Start here:** ${g.startHere}

> Agents: stop and ask the person at every sign-in, payment, legal term, identity check and final submission. Never print a client secret. Re-check anything marked unverified.
${part("Do you need your own app?", `${g.needOwnApp.text}${cite("needOwnApp", g.needOwnApp.evidence)}\n\n${composioLine(g)}`)}${part("Before approval", g.beforeApproval.text + cite("beforeApproval", g.beforeApproval.evidence))}${part("Waiting time", [g.wait.documented && `- Provider: ${g.wait.documented.text}${cite("wait.documented", g.wait.documented.evidence)}`, g.wait.reported && `- Developers: ${g.wait.reported.text}${cite("wait.reported", g.wait.reported.evidence)}`].filter(Boolean).join("\n"))}${part("Have ready", list("prerequisites"))}${part("Steps", g.steps.map((s, i) => `### ${i + 1}. ${s.title}\n\n**${OWNER[s.owner]}**${s.minutes ? `, about ${s.minutes} min` : ""}. ${s.ownerWhy}\n\n${s.detail}${cite(`steps.${i}`, s.evidence)}\n${s.values.map((v) => `\n- ${v.label}: \`${v.value}\``).join("")}${s.agentPrompt ? `\n\nPrompt for a coding agent:\n\n> ${s.agentPrompt.replace(/\n/g, "\n> ")}` : ""}`).join("\n\n"))}${part("What reviewers ask for", list("approvalChecklist"))}${part("Watch out for", list("gotchas"))}${part("If you get stuck", g.blockers.map((b, i) => `- **${b.symptom}** ${b.fix}${cite(`blockers.${i}`, b.evidence)}`).join("\n"))}${part("Still unknown", g.unknowns.map((u) => `- ${u.question} ${u.howToFindOut}`).join("\n"))}${part("What the agent tested", g.tests.map((t) => `- ${t.id} ${t.name}: ${t.result}`).join("\n"))}${part("Sources", g.sources.filter((s) => s.kind !== "test").map((s) => `- ${s.id} (${s.kind}) [${s.title.replace(/[[\]]/g, "")}](${s.url}), read ${s.fetchedAt}`).join("\n"))}`;
}
