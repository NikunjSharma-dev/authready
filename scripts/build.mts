// Builds library guides with the same agent the live site uses.
// Usage: npm run guides -- "Slack" "Google Drive"
import { writeFile } from "node:fs/promises";
const { resolveApp, runAgent } = await import("../lib/agent");
await Promise.all(
  process.argv.slice(2).map(async (name) => {
    try {
      const [app] = await resolveApp(name);
      if (!app) throw new Error("not found");
      const g = await runAgent(app, (e) => { if (e.t === "step" && e.state !== "run") console.log(`[${name}] ${e.text}`); if (e.t === "test") console.log(`[${name}] TEST ${e.pass} ${e.result.slice(0, 160)}`); }, "library");
      await writeFile(`${process.env.OUT || "data/guides"}/${g.slug}.json`, JSON.stringify(g, null, 2));
      const count = Object.values(g.labels).reduce<Record<string, number>>((a, l) => ((a[l] = (a[l] || 0) + 1), a), {});
      console.log(`[${name}] saved ${g.slug} in ${g.seconds}s`, count);
    } catch (e) { console.error(`[${name}] FAILED`, e); process.exitCode = 1; }
  }),
);
