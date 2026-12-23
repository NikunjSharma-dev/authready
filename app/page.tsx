import Link from "next/link";
import Ask from "@/components/Ask";
import { Lanes } from "@/components/Composio";
import Days from "@/components/Days";
import Terminal from "@/components/Terminal";
import catalogue from "@/data/composio.json";
import { LINKS } from "@/lib/composio";
import { LEVEL, mins, waitText } from "@/lib/format";
import type { Guide } from "@/lib/schema";
import { getGuide, libraryGuides, liveGuides, readyGuides } from "@/lib/store";
import { longestReport } from "@/lib/wait";

// Rebuilt hourly and after each live run, so visits do not use up free storage operations.
export const revalidate = 3600;

const length = (d: number) => waitText({ kind: "review", minDays: d, maxDays: d });

export default async function Home() {
  const [library, live, ready] = await Promise.all([libraryGuides(), liveGuides(), readyGuides()]);
  const known = new Set(library.map((g) => g.slug));
  const recent = (await Promise.all(live.filter((l) => !known.has(l.slug.replace(/-live$/, ""))).slice(0, 9).map((l) => getGuide(l.slug)))).filter((g): g is Guide => !!g);
  const rows = library.map((g) => ({ g, stated: g.wait.maxDays ?? g.wait.minDays, reported: longestReport(g.wait) })).sort((a, b) => (a.stated ?? a.reported ?? 0) - (b.stated ?? b.reported ?? 0));
  const max = Math.max(...rows.flatMap((r) => [r.stated ?? 0, r.reported ?? 0])) * 1.04;
  const pct = (d: number) => `${(d / max) * 100}%`;
  const managed = (catalogue as unknown as [string, string, number][]).filter((r) => r[2]).length;
  const gmail = library.find((g) => g.slug === "gmail");
  return (
    <main className="wrap">
      <div className="hero">
        <Days />
        <h1>How long until your OAuth app is <mark>approved?</mark></h1>
        <p>Get a guide with the work, the wait, the blockers and your next step. If we don&apos;t have the app yet, an agent researches it while you watch.</p>
        <Ask ready={ready} saved={live.map((l) => l.slug)} />
        <p className="small what">An OAuth app is your product&apos;s registration with a provider such as Slack. AuthReady helps you set yours up. It does not connect your users itself.</p>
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
      {gmail && <section className="plan" aria-labelledby="ship">
        <h2 id="ship">Ship today. <em>Get approved in the background.</em></h2>
        <p className="lead">Composio runs shared OAuth apps for {managed} toolkits, so your users can connect while your own app is still in review. For the other {catalogue.length - managed} you bring your own app. Each guide shows which case you are in and gives you the code to connect it.</p>
        <Lanes managed work={mins(gmail.handsOn.minMinutes, gmail.handsOn.maxMinutes)} wait={`${waitText(gmail.wait)} of review`} waits />
        <p className="links"><span className="soft">Example: Gmail</span><Link href="/g/gmail#composio">See the Gmail plan</Link><a href={LINKS.catalogue} target="_blank" rel="noreferrer">Composio&apos;s list, read 23 Dec 2026</a></p>
      </section>}
      {recent.length > 0 && <section className="band"><h2>Recently <em>researched live</em></h2><ul className="cards">{recent.map((g) => {
        const waits = g.wait.kind === "review" || g.wait.kind === "partner", reported = longestReport(g.wait);
        return <li key={g.slug}><Link href={`/g/${g.slug}`} className="card">
          <div className="head"><h3>{g.app.name}</h3><span className="tag">{LEVEL[g.difficulty.launch]} to launch</span></div>
          <dl><div><dt>Your work</dt><dd>{mins(g.handsOn.minMinutes, g.handsOn.maxMinutes)}</dd></div>
            <div className={waits ? "waits" : undefined}><dt>Approval wait</dt><dd>{g.wait.kind === "none" ? "None" : waitText(g.wait)}</dd>{waits && reported && <dd className="note">Reported: {length(reported)}</dd>}</div></dl>
          <p className="soft small">{g.headline}</p>
        </Link></li>;
      })}</ul></section>}
      {gmail && <Terminal g={gmail} />}
    </main>
  );
}
