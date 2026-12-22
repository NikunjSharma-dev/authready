import Link from "next/link";
import Ask from "@/components/Ask";
import { LEVEL, mins, waitText } from "@/lib/format";
import type { Guide } from "@/lib/schema";
import { getGuide, libraryGuides, liveGuides } from "@/lib/store";

export const dynamic = "force-dynamic";

function Card({ g }: { g: Guide }) {
  const waits = g.wait.kind !== "none";
  return (
    <li><Link href={`/g/${g.slug}`}>
      <h3>{g.app.name}</h3>
      <div className="bar" aria-hidden><i style={{ flexGrow: 1 }} />{waits && <i style={{ flexGrow: g.wait.maxDays ? Math.min(9, 1 + Math.sqrt(g.wait.maxDays)) : g.wait.kind === "unknown" ? 0.3 : 4 }} />}</div>
      <p className="small">{mins(g.handsOn.minMinutes, g.handsOn.maxMinutes)} of work. {waits ? `Wait: ${waitText(g.wait).toLowerCase()}.` : "No approval wait."} {LEVEL[g.difficulty.launch]}.</p>
      <p className="soft small" style={{ marginTop: 6 }}>{g.headline}</p>
    </Link></li>
  );
}

export default async function Home() {
  const [library, live] = await Promise.all([libraryGuides(), liveGuides()]);
  const known = new Set(library.map((g) => g.slug));
  const recent = (await Promise.all(live.filter((l) => !known.has(l.slug)).slice(0, 9).map((l) => getGuide(l.slug)))).filter((g): g is Guide => !!g);
  library.sort((a, b) => a.difficulty.launch - b.difficulty.launch || a.handsOn.maxMinutes - b.handsOn.maxMinutes);
  return (
    <main>
      <div className="ice"><div className="wrap" style={{ paddingBlock: "clamp(36px, 7vw, 84px)" }}>
        <h1 style={{ fontSize: "clamp(36px, 6vw, 62px)", maxWidth: 860 }}>How long until your OAuth app is approved?</h1>
        <p style={{ fontSize: 19, maxWidth: 600, margin: "20px 0 28px" }}>Get a guide with the work, the wait, the blockers and your next step. If we don&apos;t have the app yet, an agent researches it while you watch.</p>
        <Ask />
      </div></div>
      <div className="wrap band" id="guides">
        <h2>Ready guides</h2>
        <ul className="apps">{library.map((g) => <Card key={g.slug} g={g} />)}</ul>
        <p className="key"><span><i style={{ background: "var(--ink)" }} />Your work</span><span><i style={{ background: "var(--wait)" }} />Waiting for approval</span><span>Not to scale</span></p>
        {recent.length > 0 && <><h2 style={{ marginTop: 56 }}>Recently researched live</h2><ul className="apps">{recent.map((g) => <Card key={g.slug} g={g} />)}</ul></>}
      </div>
    </main>
  );
}
