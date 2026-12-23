import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import Ask from "@/components/Ask";
import catalogue from "@/data/composio.json";
import { closeNames, exact, isSite, nameKey, type Row } from "@/lib/names";
import { getGuide, readyGuides, slugify } from "@/lib/store";
import Live from "./Live";

export const metadata: Metadata = { title: "Live research", robots: { index: false } };

export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { q, fresh, sure } = await searchParams;
  const query = typeof q === "string" ? q.trim().slice(0, 120) : "";
  if (query && fresh !== "1" && sure !== "1" && !isSite(query)) {
    const rows = catalogue as unknown as Row[], ready = await readyGuides(), have = ready[exact(query, rows)?.[1] || ""];
    if (have) redirect(`/g/${have}`);
    const saved = await getGuide(slugify(query));
    if (saved && nameKey(saved.app.name) === nameKey(query)) redirect(`/g/${saved.slug}`);
    // Research takes a minute and uses one of today's free runs, so a likely typo gets a question first.
    const close = closeNames(query, rows);
    if (close.length) return (
      <main className="wrap" style={{ paddingBlock: "28px 60px" }}>
        <h1 style={{ fontSize: 36 }}>Did you mean {close.length === 1 ? close[0][0] : "one of these"}?</h1>
        <p className="soft" style={{ marginTop: 12 }}>We don&apos;t know an app called &ldquo;{query}&rdquo;.</p>
        <ul className="list" style={{ marginTop: 24, maxWidth: 640 }}>{close.map((r) => (
          <li key={r[1]} style={{ display: "flex", gap: 16, alignItems: "center" }}><div style={{ flex: 1 }}><b>{r[0]}</b><br /><span className="soft small">{ready[r[1]] ? "Guide ready" : "Researched live, 30 to 60 seconds"}</span></div><Link className="btn" prefetch={false} href={ready[r[1]] ? `/g/${ready[r[1]]}` : `/generate?q=${encodeURIComponent(r[0])}`}>Yes, {r[0]}</Link></li>
        ))}</ul>
        <p style={{ marginTop: 28 }}><Link className="btn alt" prefetch={false} style={{ maxWidth: "100%" }} href={`/generate?q=${encodeURIComponent(query)}&sure=1`}>No, research what I typed</Link></p>
      </main>
    );
  }
  return <main className="wrap" style={{ paddingBlock: "28px 60px" }}>{query ? <Live key={query} q={query} fresh={fresh === "1"} /> : <><h1 style={{ fontSize: 36, marginBottom: 24 }}>Which app?</h1><Ask ready={await readyGuides()} /></>}</main>;
}
