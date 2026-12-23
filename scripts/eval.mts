// Scores saved guides against facts we looked up by hand on the provider's pages.
// Usage: npx tsx scripts/eval.mts <folder of guide JSON> [another folder to compare]
import { readFile } from "node:fs/promises";
import { needsPerson } from "../lib/owners";
import type { Guide } from "../lib/schema";
import { quotesProvider } from "../lib/wait";

type Old = { wait: { reported?: { text: string } | null } };
const facts: Record<string, [string, RegExp][]> = {
  zoom: [["app manifest", /manifest/i], ["4+ week notice", /(4\s?\+|four or more|over four|4 or more|at least four)[ -]weeks?/i], ["10 week report", /10\+?[ -]weeks?/i]],
  dropbox: [["50 user threshold", /\b50\b/], ["production status", /production (status|approval)/i]],
  pipedrive: [["slow review notice", /longer/i], ["developer wait", /42 business days|two months|2 months/i]],
  notion: [["public connection", /public (connection|integration)/i], ["client credentials by Basic auth", /basic auth/i]],
  "google-drive": [["100 user cap", /\b100\b/], ["7 day test tokens", /(7|seven)[ -]days?/i]],
  xero: [["30 minute token", /30[ -]minutes?/i], ["connection limit", /\b(25|5) (connections?|organi[sz]ations?|tenants?)|(connection|tenant|organi[sz]ation) (limit|cap)|limit(ed)? (of|to) (25|5)\b/i]],
};
/** What a reader sees, without sources, quotes or the check log. */
const visible = (g: Guide) => JSON.stringify([g.headline, g.startHere, g.needOwnApp.text, g.wait, g.beforeApproval.text, g.scopeTiers, g.automation, g.prerequisites, g.steps, g.approvalChecklist, g.gotchas, g.blockers], (k, v) => (k === "evidence" ? undefined : v));

for (const dir of process.argv.slice(2)) {
  let hit = 0, all = 0, wrongOwner = 0, mixed = 0, cited = 0, claims = 0, seconds = 0, n = 0;
  console.log(`\n${dir}`);
  for (const [slug, list] of Object.entries(facts)) {
    let g: Guide;
    try { g = JSON.parse(await readFile(`${dir}/${slug}.json`, "utf8")); } catch { console.log(`  ${slug}: no guide`); continue; }
    const text = visible(g), missing = list.filter(([, re]) => !re.test(text)).map(([name]) => name);
    const owners = g.steps.filter((s) => s.owner === "agent" && needsPerson(s) && !["cimd", "dcr"].includes(g.automation?.route)).length;
    const reports = g.wait.reports || [(g as unknown as Old).wait.reported].filter(Boolean);
    const provider = reports.filter((r) => quotesProvider(r!.text, g.app.name) || !/developers?|users?|someone|waited|waiting|stuck/i.test(r!.text)).length;
    const labels = Object.values(g.labels), backed = labels.filter((l) => l !== "unverified").length;
    hit += list.length - missing.length; all += list.length; wrongOwner += owners; mixed += provider; cited += backed; claims += labels.length; seconds += g.seconds; n++;
    console.log(`  ${slug}: facts ${list.length - missing.length}/${list.length}${missing.length ? ` (missing: ${missing.join(", ")})` : ""}, console steps given to the agent ${owners}, claims with a source ${backed}/${labels.length}, ${g.seconds}s`);
  }
  if (n) console.log(`  TOTAL over ${n} guides: facts ${hit}/${all}, console steps given to the agent ${wrongOwner}, provider statements filed as developer reports ${mixed}, claims with a source ${Math.round((cited / claims) * 100)}% of ${claims}, average ${Math.round(seconds / n)}s`);
}
