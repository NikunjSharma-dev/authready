import Link from "next/link";
import Ask from "@/components/Ask";
import Days from "@/components/Days";
import { LEVEL, mins, waitText } from "@/lib/format";
import type { Guide } from "@/lib/schema";
import { getGuide, libraryGuides, liveGuides } from "@/lib/store";
import { longestReport } from "@/lib/wait";

// Rebuilt hourly and after each live run, so visits do not use up free storage operations.
export const revalidate = 3600;

const length = (d: number) => waitText({ kind: "review", minDays: d, maxDays: d });

export default async function Home() {
  const [library, live] = await Promise.all([libraryGuides(), liveGuides()]);
  const known = new Set(library.map((g) => g.slug));
  const recent = (await Promise.all(live.filter((l) => !known.has(l.slug)).slice(0, 9).map((l) => getGuide(l.slug)))).filter((g): g is Guide => !!g);
  const rows = library.map((g) => ({ g, stated: g.wait.maxDays ?? g.wait.minDays, reported: longestReport(g.wait) })).sort((a, b) => (a.stated ?? a.reported ?? 0) - (b.stated ?? b.reported ?? 0));
  const max = Math.max(...rows.flatMap((r) => [r.stated ?? 0, r.reported ?? 0])) * 1.04;
  const pct = (d: number) => `${(d / max) * 100}%`;
  return (
    <main className="wrap">
      <div className="hero">
        <Days />
        <h1>How long until your OAuth app is approved?</h1>
        <p>Get a guide with the work, the wait, the blockers and your next step. If we don&apos;t have the app yet, an agent researches it while you watch.</p>
        <Ask />
      </div>
      <section id="guides" aria-label="Ready guides">
        <div className="chart">
          {rows.map(({ g, stated, reported }, n) => (
            <Link key={g.slug} href={`/g/${g.slug}`} className="row" style={{ "--n": n } as React.CSSProperties}>
              <span><b>{g.app.name}</b><span className="soft small">{mins(g.handsOn.minMinutes, g.handsOn.maxMinutes)} of work</span></span>
              <span className="lane" aria-hidden><i className="do" />{stated ? <i className="wait" style={{ width: pct(stated) }} /> : reported ? <i className="guess" style={{ width: pct(reported) }} /> : null}{reported && <span className="pin" style={{ left: pct(reported) }} />}</span>
              <span className="end">{g.wait.kind === "unknown" ? "No review found" : stated ? `${waitText(g.wait)} wait` : "No official time"}{reported && <span className="soft small">Longest report: {length(reported)}</span>}</span>
            </Link>
          ))}
          <p className="key"><span><i style={{ background: "var(--you)" }} />Your work, not to scale</span><span><i className="wait" />Wait the provider states</span><span><i className="guess" />No official time</span><span><i className="dot-key" />Longest wait a developer reported</span></p>
        </div>
      </section>
      {recent.length > 0 && <section className="band"><h2>Recently researched live</h2><ul className="cards">{recent.map((g) => <li key={g.slug}><Link href={`/g/${g.slug}`} className="card"><h3>{g.app.name}</h3><p className="small">{mins(g.handsOn.minMinutes, g.handsOn.maxMinutes)} of work. {g.wait.kind === "none" ? "No approval wait." : `Wait: ${waitText(g.wait).toLowerCase()}.`} {LEVEL[g.difficulty.launch]} to launch.</p><p className="soft small">{g.headline}</p></Link></li>)}</ul></section>}
    </main>
  );
}
