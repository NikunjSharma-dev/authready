"use client";
import { useState } from "react";
import type { Label } from "@/lib/schema";
import type { Answer } from "@/lib/unstick";
import { Copy, Evidence, type PartialGuide } from "./Guide";

export default function Unstick({ slug, name, examples }: { slug: string; name: string; examples: string[] }) {
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [a, setAnswer] = useState<Answer>();

  async function send(e: React.FormEvent) {
    e.preventDefault();
    if (busy || !text.trim()) return;
    setBusy(true); setError(""); setAnswer(undefined);
    try {
      const res = await fetch("/api/unstick", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ slug, problem: text }), signal: AbortSignal.timeout(180_000) });
      const data = await res.json();
      if (res.ok) setAnswer(data); else setError(data.error);
    } catch {
      setError("The connection dropped. Try again.");
    }
    setBusy(false);
  }

  // Reuse the guide's evidence chip by giving it the shape it expects.
  const labels: Record<string, Label> = a ? { ...(a.labels.cause && { cause: a.labels.cause }), ...Object.fromEntries(a.labels.steps.flatMap((l, i) => (l ? [[`s${i}`, l]] : []))) } : {};
  const g: PartialGuide = { labels, sources: a?.sources };
  return (
    <section id="stuck" className="wrap band">
      <h2>Stuck? Paste what {name} told you</h2>
      <p style={{ maxWidth: 680, marginBottom: 18 }}>An error message or a reviewer&apos;s email both work. The agent looks up that exact problem and shows its sources.</p>
      <form onSubmit={send} style={{ maxWidth: 720 }}>
        <label htmlFor="problem" className="sr-only">Error or reviewer message</label>
        <textarea id="problem" className="field" rows={5} maxLength={4000} value={text} onChange={(e) => setText(e.target.value)} placeholder="Paste the error or message here" required aria-describedby="privacy" />
        {examples.length > 0 && !text && <p className="small examples"><span className="soft">Try one</span>{examples.map((x) => <button type="button" key={x} onClick={() => setText(x)}>{x}</button>)}</p>}
        <p id="privacy" className="soft small" style={{ margin: "10px 0 14px" }}>Email addresses and anything that looks like a key are hidden before research. Nothing you paste is saved.</p>
        <button className="btn" disabled={busy}>{busy ? "Looking into it…" : "Find the fix"}</button>
      </form>
      <div aria-live="polite">
        {busy && <p className="soft" style={{ marginTop: 16 }}>Searching docs and developer threads. This takes about 20 seconds.</p>}
        {error && <p role="alert" style={{ marginTop: 16 }}>{error}</p>}
        {a && <div className="answer">
          <h3>Likely cause</h3>
          <div>{a.cause.text}<Evidence g={g} path="cause" ev={a.cause.evidence} /></div>
          <h3>What to do</h3>
          <ol className="list">{a.steps.map((s, i) => <li key={i}>{i + 1}. {s.text}{a.labels.steps[i] ? <Evidence g={g} path={`s${i}`} ev={s.evidence} /> : <span className="soft small"> General advice, no source.</span>}</li>)}</ol>
          {a.reply && <><h3>Draft reply to the reviewer</h3><p className="soft small">Fill in the brackets and check every statement is true before you send it.</p><pre>{a.reply}</pre><Copy text={a.reply}>Copy reply</Copy></>}
          <h3>If that fails</h3><p>{a.ifThatFails}</p>
        </div>}
      </div>
    </section>
  );
}
