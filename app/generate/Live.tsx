"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import GuideView, { type PartialGuide } from "@/components/Guide";
import type { RunEvent, Source } from "@/lib/schema";

type Step = Extract<RunEvent, { t: "step" }>;
type Test = Extract<RunEvent, { t: "test" }>;

export default function Live({ q, fresh }: { q: string; fresh: boolean }) {
  const router = useRouter();
  const [steps, setSteps] = useState<Step[]>([]);
  const [sources, setSources] = useState<Source[]>([]);
  const [tests, setTests] = useState<Test[]>([]);
  const [app, setApp] = useState<{ name: string; domain: string; about: string }>();
  const [draft, setDraft] = useState<PartialGuide>();
  const [options, setOptions] = useState<{ name: string; domain: string; about: string }[]>();
  const [error, setError] = useState("");
  const [secs, setSecs] = useState(0);
  const running = useRef(false);

  const run = useCallback(async (query: string, picked: boolean) => {
    if (running.current) return;
    running.current = true;
    setSteps([]); setSources([]); setTests([]); setDraft(undefined); setOptions(undefined); setError(""); setSecs(0);
    const t0 = Date.now();
    const timer = setInterval(() => setSecs(Math.round((Date.now() - t0) / 1000)), 1000);
    let ended = false;
    const on = (e: RunEvent) => {
      if (e.t === "step") setSteps((s) => (s.some((x) => x.id === e.id) ? s.map((x) => (x.id === e.id ? e : x)) : [...s, e]));
      if (e.t === "app") setApp(e);
      if (e.t === "source") setSources((s) => [...s, e.source]);
      if (e.t === "test") setTests((s) => [...s, e]);
      if (e.t === "partial") setDraft(e.draft as PartialGuide);
      if (e.t === "choose") { ended = true; setOptions(e.options); }
      if (e.t === "error") { ended = true; setError(e.text); }
      if (e.t === "done") { ended = true; router.replace(`/g/${e.slug}`); }
    };
    try {
      const res = await fetch("/api/generate", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ q: query, picked, fresh }) });
      if (res.status === 400) { ended = true; setError((await res.json()).error); return; }
      if (!res.ok || !res.body) throw new Error();
      const reader = res.body.pipeThrough(new TextDecoderStream()).getReader();
      let buf = "";
      for (;;) {
        // The server sends a heartbeat every 10 seconds, so 40 silent seconds means it is gone.
        let quiet: ReturnType<typeof setTimeout> | undefined;
        const { done, value } = await Promise.race([reader.read(), new Promise<never>((_, no) => { quiet = setTimeout(() => no(new Error("quiet")), 40_000); })]).finally(() => clearTimeout(quiet));
        if (done) break;
        buf += value;
        const lines = buf.split("\n");
        buf = lines.pop()!;
        for (const l of lines) if (l.trim()) on(JSON.parse(l));
      }
      if (!ended) throw new Error();
    } catch {
      if (!ended) setError("The connection dropped before the guide was finished. Try again.");
    } finally {
      clearInterval(timer);
      running.current = false;
    }
  }, [fresh, router]);

  // eslint-disable-next-line react-hooks/set-state-in-effect -- opening this page starts the run
  useEffect(() => { void run(q, false); }, [q, run]);

  if (options) return (
    <><h1 style={{ fontSize: 36 }}>Which one do you mean?</h1><ul className="list" style={{ marginTop: 24, maxWidth: 640 }}>{options.map((o) => (
      <li key={o.domain} style={{ display: "flex", gap: 16, alignItems: "center" }}><div style={{ flex: 1 }}><b>{o.name}</b> <span className="soft">{o.domain}</span><br />{o.about}</div><button className="btn" onClick={() => run(`${o.name} (${o.domain})`, true)}>This one</button></li>
    ))}</ul></>
  );
  return (
    <div className="live">
      <aside>
        <h2 style={{ marginBottom: 6, overflowWrap: "anywhere" }}>{error ? "Research stopped" : `Researching ${app?.name || q}`}</h2>
        <p className="soft small" style={{ marginBottom: 16 }}>{error ? "" : `${secs}s so far. Most apps take 30 to 60 seconds.`}</p>
        <ol className="log" aria-live="polite">{steps.map((s) => <li key={s.id}><i className={`dot ${error && s.state === "run" ? "warn" : s.state}`} /><span>{s.text}</span></li>)}</ol>
        {error && <div role="alert" style={{ marginTop: 16 }}><p style={{ marginBottom: 14 }}>{error}</p><button className="btn" onClick={() => run(q, false)}>Try again</button><p style={{ marginTop: 20 }}>Or read a guide that is ready now:</p><p className="links" style={{ marginTop: 8 }}><Link href="/g/slack">Slack</Link><Link href="/g/gmail">Gmail</Link><Link href="/g/linkedin">LinkedIn</Link></p></div>}
        {tests.length > 0 && <><h3 style={{ marginTop: 24 }}>Live checks</h3><ul className="list" style={{ marginTop: 8 }}>{tests.map((t, i) => <li key={i} className="small">{t.name}: {t.pass ? "responded" : t.pass === false ? "failed" : "unclear"}</li>)}</ul></>}
        {sources.length > 0 && <><h3 style={{ marginTop: 24 }}>Pages read</h3><ul className="small pages" style={{ marginTop: 8, display: "grid", gap: 6 }}>{sources.map((s) => <li key={s.id}><a href={s.url} target="_blank" rel="noreferrer nofollow">{s.title}</a> <span className="soft">{s.kind === "official" ? "official" : "third party"}</span></li>)}</ul></>}
      </aside>
      <div>{draft ? <GuideView live g={{ ...draft, app: draft.app || app }} /> : !error && <><p className="soft" style={{ fontSize: 19, maxWidth: 560 }}>The guide will appear here as the agent writes it. First it reads the provider&apos;s docs, checks the live OAuth endpoints and looks for developer reports about approval.</p><div className="bones" aria-hidden>{[48, 92, 78, 0, 86, 64, 90].map((w, i) => <i key={i} style={{ width: `${w}%` }} />)}</div></>}</div>
    </div>
  );
}
