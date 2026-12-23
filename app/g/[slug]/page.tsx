import type { Metadata } from "next";
import { headers } from "next/headers";
import Link from "next/link";
import { notFound } from "next/navigation";
import GuideView, { Copy } from "@/components/Guide";
import Tabs from "@/components/Tabs";
import Unstick from "@/components/Unstick";
import { toMarkdown } from "@/lib/format";
import { getGuide } from "@/lib/store";

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const g = await getGuide((await params).slug);
  return g ? { title: `${g.app.name} OAuth app guide`, description: g.headline, alternates: { canonical: `/g/${g.slug.replace(/-live$/, "")}` }, openGraph: { title: `${g.app.name} OAuth app guide`, description: g.headline, siteName: "AuthReady", type: "article" } } : { title: "Guide not found" };
}

export default async function Page({ params }: Props) {
  const g = await getGuide((await params).slug);
  if (!g) notFound();
  const h = await headers();
  const url = `${h.get("x-forwarded-proto") || "http"}://${h.get("host")}/g/${g.slug}`;
  const count = (l: string) => Object.values(g.labels).filter((x) => x === l).length;
  return (
    <main>
      <Tabs items={[["overview", "Overview"], ["composio", "Composio"], ["steps", "Steps"], ["prepare", "Prepare"], ["requirements", "Requirements"], ["stuck", "Stuck?"], ["sources", "Sources"]]} />
      <GuideView g={g}>
        <p className="small soft" style={{ marginTop: 12 }}>Researched {g.createdAt.slice(0, 10)}{g.origin === "live" ? " by the live agent. No person has reviewed it." : g.review ? `, sample rechecked against provider pages ${g.review.date}.` : " by the agent."} {g.tests.length} live checks. Claims: {count("tested") > 0 && `${count("tested")} tested, `}{count("documented")} documented, {count("reported")} reported, {count("unverified")} unverified.</p>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 10, marginTop: 18 }}>
          <a className="btn" href="#steps">Start the steps</a>
          <a className="btn alt" href="#prepare">Get config and code</a>
          <Copy className="btn alt" text={url}>Copy link</Copy>
          <Copy className="btn alt" text={toMarkdown(g, url)}>Copy Markdown</Copy>
          <a className="btn alt" href={`/g/${g.slug}.json`} target="_blank" rel="noreferrer">View JSON</a>
          <Link className="btn alt" href={`/generate?q=${encodeURIComponent(g.app.domain)}&fresh=1`} prefetch={false}>Research it again</Link>
        </div>
      </GuideView>
      <div style={{ borderTop: "1px solid var(--line)" }}><Unstick slug={g.slug} name={g.app.name} examples={g.blockers.slice(0, 3).map((b) => b.symptom)} /></div>
      <div id="sources" className="ice"><div className="wrap band cols">
        <section><h2>What checking changed</h2>
          {g.review && <ul className="list">{g.review.notes.map((n, i) => <li key={i}><b>Rechecked. </b>{n}</li>)}</ul>}
          {g.checkLog.length ? <ul className="list">{g.checkLog.map((l, i) => <li key={i} className="small"><b>{l.kind === "corrected" ? "Corrected. " : "Not verified. "}</b>{l.why}<br /><span className="soft">{l.after ? <>Was: {l.before}<br />Now: {l.after}</> : l.before}</span></li>)}</ul> : <p>The automatic check found nothing to correct.</p>}
        </section>
        <section><h2>Sources</h2><ul className="list">{g.sources.filter((s) => s.kind !== "test").map((s) => <li key={s.id} className="small"><a href={/^https?:/.test(s.url) ? s.url : undefined} target="_blank" rel="noreferrer nofollow">{s.title}</a><br /><span className="soft">{s.kind === "official" ? "Official" : "Third party"}, {new URL(s.url).hostname}, read {s.fetchedAt}</span></li>)}</ul></section>
      </div></div>
    </main>
  );
}
