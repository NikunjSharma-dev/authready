"use client";
import { useEffect, useState } from "react";
import { BIAS, composioLine, LABEL, LEVEL, mins, OWNER, waitNote, waitRows, waitText } from "@/lib/format";
import type { Guide, Label } from "@/lib/schema";
import { termsFor } from "@/lib/terms";
import { personalise } from "@/lib/yours";
import Composio from "./Composio";
import Prepare from "./Prepare";
import YoursBar, { useYours } from "./Yours";

type Deep<T> = T extends (infer U)[] ? (Deep<U> | undefined)[] : T extends object ? { [K in keyof T]?: Deep<T[K]> } : T;
export type PartialGuide = Deep<Guide>;
type Ev = Deep<{ source: string; quote: string }[]>;
const web = (u?: string) => (u && /^https?:\/\//.test(u) ? u : undefined);

export const Tick = ({ on }: { on: boolean }) => <svg className={`tick ${on ? "" : "off"}`} viewBox="0 0 16 16" aria-hidden><path d="M3.5 8.5l3 3 6-7" /></svg>;

export function Copy({ text, children = "Copy", className = "copy", what }: { text: string; children?: React.ReactNode; className?: string; /** Names the value for screen readers, because a page has many Copy buttons. */ what?: string }) {
  const [state, set] = useState<"" | "Copied" | "Copy failed">("");
  const [last, setLast] = useState("Copied");
  return (
    <button type="button" className={className} aria-label={what && `Copy ${what}`} onClick={async () => {
      let r: "Copied" | "Copy failed" = "Copied";
      try { await navigator.clipboard.writeText(text); } catch { r = "Copy failed"; }
      setLast(r); set(r);
      setTimeout(() => set(""), 1600);
    }}>
      <span className="swap"><span data-off={state ? "" : undefined}>{children}</span><span data-off={state ? undefined : ""} aria-hidden style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>{last === "Copied" && <Tick on={!!state} />}{last}</span></span>
      <span className="sr-only" aria-live="polite">{state}</span>
    </button>
  );
}

export function Evidence({ g, path, ev }: { g: PartialGuide; path: string; ev?: Ev }) {
  const label = g.labels?.[path] as Label | undefined;
  if (!label) return null; // still streaming
  return (
    <details className={`ev ${label}`}>
      <summary>{LABEL[label]}</summary>
      <div className="cite">
        {ev?.length ? ev.map((e, i) => {
          const s = g.sources?.find((x) => x?.id === e?.source);
          return <div key={i}><q>{e?.quote}</q><span className="soft">{s?.kind === "test" ? "Agent test" : s?.kind === "official" ? "Official" : "Third party"}: </span><a href={web(s?.url)} target="_blank" rel="noreferrer nofollow">{s?.title}</a><span className="soft">, {s?.fetchedAt}</span></div>;
        }) : <span>We found no source that backs this. Check it before you rely on it.</span>}
      </div>
    </details>
  );
}

function Claims({ g, name, title }: { g: PartialGuide; name: "prerequisites" | "approvalChecklist" | "gotchas"; title: string }) {
  const items = g[name];
  if (!items?.length) return null;
  return (
    <section><h2>{title}</h2><ul className="list">{items.map((c, i) => c?.text && (
      <li key={i}>{name === "prerequisites" && (c as { blocker?: boolean }).blocker && <b style={{ color: "var(--bad)" }}>Can block you. </b>}{c.text}<Evidence g={g} path={`${name}.${i}`} ev={c.evidence} /></li>
    ))}</ul></section>
  );
}

export default function GuideView({ g: plain, live = false, children }: { g: PartialGuide; live?: boolean; children?: React.ReactNode }) {
  const [yours, setYours] = useYours(live);
  const g = personalise(plain, yours);
  // New research can change the steps, so ticks belong to one version of a guide.
  const key = `authready:${g.slug}:${g.createdAt?.slice(0, 19)}`;
  const [done, setDone] = useState<number[]>([]);
  useEffect(() => {
    if (live) return;
    // Ticks live in the browser, so they can only be read after hydration.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    try { const saved: unknown = JSON.parse(localStorage.getItem(key) || "[]"); setDone(Array.isArray(saved) ? saved.filter((n) => Number.isInteger(n)) : []); } catch {}
  }, [key, live]);
  const toggle = (i: number) => {
    const next = done.includes(i) ? done.filter((x) => x !== i) : [...done, i];
    setDone(next);
    try { localStorage.setItem(key, JSON.stringify(next)); } catch {}
  };

  const steps = g.steps?.filter((s) => s?.title) || [];
  const work = steps.filter((s) => s?.owner && s.owner !== "provider");
  const agentish = work.filter((s) => s?.owner !== "you").length;
  const d = g.difficulty, h = g.handsOn, w = g.wait;
  const rows = waitRows({ kind: "unknown", minDays: null, maxDays: null, documented: null, notice: null, reports: [], ...w } as Guide["wait"]);
  const Head = live ? "div" : "header";
  return (
    <>
      <Head id={live ? undefined : "overview"} className={live ? "" : "ice"}>
        <div className={live ? "" : "wrap intro"} style={{ paddingBlock: live ? 0 : "clamp(30px, 5vw, 56px) 36px" }}>
          <h1 style={{ fontSize: live ? 32 : "clamp(34px, 5vw, 52px)" }}>{g.app?.name} OAuth app</h1>
          <p style={{ fontSize: 19, maxWidth: 720, marginTop: 14 }}>{g.headline}</p>
          {children && <div className="acts">{children}</div>}
          <dl className="verdict">
            <div><dt>Getting it approved</dt><dd><p className="big">{d?.launch ? LEVEL[d.launch] : "…"}</p><p>{d?.testing ? `${LEVEL[d.testing]} to test with first users` : ""}</p></dd></div>
            <div><dt>Your hands-on work</dt><dd><p className="big">{h?.minMinutes != null && h.maxMinutes != null ? mins(h.minMinutes, h.maxMinutes) : "…"}</p><p>{g.fieldTest ? `Our estimate. A real run took ${g.fieldTest.minutes} min, ${g.fieldTest.stoppedAt}` : "Our estimate, not timed"}</p></dd></div>
            <div className={w?.kind && w.kind !== "none" && w.kind !== "unknown" ? "waits" : ""}><dt>Waiting on {g.app?.name || "them"}</dt><dd><p className="big">{waitText(w as Guide["wait"])}</p><p>{w?.kind === "partner" ? "Needs partner or business approval" : w?.kind === "review" ? "Review before full launch" : w?.kind === "none" ? "No review found for this route" : w?.kind === "unknown" ? "We found no clear answer" : ""}</p>{g.labels && waitNote(g as Guide) && <p style={{ marginTop: 4 }}>{waitNote(g as Guide)}</p>}</dd></div>
            <div><dt>An agent can help with</dt><dd><p className="big">{work.length ? `${agentish} of ${work.length} steps` : "…"}</p><p>{work.length ? `${work.filter((s) => s?.owner === "agent").length} on its own, the rest with you${steps.length > work.length ? `. ${steps.length - work.length === 1 ? "One more step is" : `${steps.length - work.length} more steps are`} waiting` : ""}` : ""}</p></dd></div>
          </dl>
          {steps.length > 1 && <>
            <div className="track" aria-label="Order of work">
              {steps.map((s, i) => <a key={i} href={`#step-${i + 1}`} className={s?.owner || ""} aria-label={`Step ${i + 1}: ${s?.title}`} title={`${i + 1}. ${s?.title}`} style={{ flexGrow: s?.owner === "provider" ? 5 : Math.min(4, 1 + (s?.minutes || 0) / 40) }}>{s?.owner === "provider" ? "Wait" : i + 1}</a>)}
            </div>
            <div className="key"><span><i style={{ background: "var(--agent)" }} />Agent</span><span><i style={{ background: "var(--both)" }} />Agent + you</span><span><i style={{ background: "var(--you)" }} />You</span><span><i style={{ background: "var(--amber)" }} />Waiting on the provider</span><span>Numbers match the steps below. Widths are rough.</span></div>
          </>}
        </div>
      </Head>
      {g.startHere && <div className={`start ${live ? "flat" : ""}`}><div className="wrap"><div><b>Start here</b><p>{g.startHere}</p>{web(g.consoleUrl || undefined) && <a className="btn light" href={web(g.consoleUrl!)} target="_blank" rel="noreferrer">Open the console</a>}</div></div></div>}

      <div className={live ? "" : "wrap"}>
        {!live && <YoursBar value={yours} onChange={setYours} />}
        {!live && <details className="more words"><summary><h2>New to OAuth? The words in this guide</h2></summary><dl>{termsFor(g as Guide).map((t) => <div key={t.word}><dt>{t.word}</dt><dd>{t.means}</dd></div>)}</dl></details>}
        <div className="band cols">
          {g.needOwnApp?.text && <section><h2>Do you need your own app?</h2><div>{g.needOwnApp.text}<Evidence g={g} path="needOwnApp" ev={g.needOwnApp.evidence} /></div>{g.composio?.status && live && <p style={{ marginTop: 12 }}>{composioLine(g as Guide)} <a href="https://docs.composio.dev/toolkits/managed-auth" target="_blank" rel="noreferrer">Composio&apos;s list</a></p>}</section>}
          {g.beforeApproval?.text && <section><h2>What works before approval</h2><div>{g.beforeApproval.text}<Evidence g={g} path="beforeApproval" ev={g.beforeApproval.evidence} /></div></section>}
          {!!rows.length && <section><h2>How long approval takes</h2><ul className="list">{rows.map((r) => r.c.text && <li key={r.path}><b>{r.who}. </b>{r.c.text}<Evidence g={g} path={r.path} ev={r.c.evidence} /></li>)}</ul>{!!w?.reports?.length && <p className="soft small">{BIAS}</p>}</section>}
          {!!g.fieldTest && <section><h2>We did this for real</h2><p>{g.fieldTest.date}: {g.fieldTest.minutes} minutes by hand, {g.fieldTest.stoppedAt}. We had estimated {g.fieldTest.estimate}.</p><ul className="list" style={{ marginTop: 12 }}>{g.fieldTest.wrong?.map((x, i) => x && <li key={i}><b>Our guide was wrong. </b>{x.found}<br /><span className="soft">Fixed: {x.fixed}</span></li>)}{g.fieldTest.worked?.map((x, i) => <li key={`w${i}`}><b>Worked. </b>{x}</li>)}</ul></section>}
        </div>

        {!!g.scopeTiers?.length && <section style={{ paddingBottom: 60 }}><h2>Your scopes decide the path</h2><ul className="tiers">{g.scopeTiers.map((t, i) => t?.tier && <li key={i}><h3>{t.tier}</h3><div><p className="soft">{t.lets}</p>{!!t.scopes?.length && <p style={{ marginTop: 8 }}>{t.scopes.map((x, j) => <code key={j}>{x}</code>)}</p>}</div><div>{t.needs}<Evidence g={g} path={`scopeTiers.${i}`} ev={t.evidence} /></div></li>)}</ul></section>}

        {!live && <Composio g={g as Guide} yours={yours} />}

        {!!steps.length && <section id="steps" style={{ paddingBottom: 48 }}>
          <h2>Steps{!live && done.length > 0 && <span className="soft" style={{ fontSize: 16, marginLeft: 12 }}>{done.filter((i) => i < steps.length).length} of {steps.length} done</span>}</h2>
          {!live && <div className="meter" aria-hidden><i style={{ width: `${(done.filter((i) => i < steps.length).length / steps.length) * 100}%` }} /></div>}
          {steps.map((s, i) => s && <article key={i} id={`step-${i + 1}`} className={`step ${done.includes(i) ? "done" : ""}`}>
            <input type="checkbox" className="check" aria-label={`Mark step ${i + 1} done`} checked={done.includes(i)} disabled={live} onChange={() => toggle(i)} />
            <div className={`who ${s.owner || ""}`}>{s.owner ? OWNER[s.owner as keyof typeof OWNER] : ""}<span>{s.minutes ? `about ${s.minutes} min` : s.owner === "provider" ? "waiting" : ""}</span></div>
            <div className="body">
              <h3>{i + 1}. {s.title}</h3>
              <div>{s.detail}<Evidence g={g} path={`steps.${i}`} ev={s.evidence} /></div>
              {s.ownerWhy && <p className="soft small">{s.ownerWhy}</p>}
              {s.values?.map((v, j) => v?.value && <div className="val" key={j}><div><span className="soft">{v.label}</span><br /><code>{v.value}</code></div><Copy text={v.value} what={v.label} /></div>)}
              {s.agentPrompt && <Copy className="prompt" text={s.agentPrompt} what={`prompt for your coding agent, step ${i + 1}`}><svg width="15" height="15" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden><rect x="5.5" y="5.5" width="8" height="8" /><path d="M10.5 3V2.5h-8v8H3" /></svg>Copy prompt for your coding agent</Copy>}
            </div>
          </article>)}
        </section>}

        {!live && <Prepare g={g as Guide} yours={yours} onName={(name) => setYours({ ...yours, name })} />}

        <div id="requirements" className="cols" style={{ paddingBottom: 60 }}>
          <Claims g={g} name="prerequisites" title="Have these ready" />
          <Claims g={g} name="approvalChecklist" title="What reviewers ask for" />
          <Claims g={g} name="gotchas" title="Watch out for" />
          {!!g.blockers?.length && <section><h2>If you get stuck</h2><ul className="list">{g.blockers.map((b, i) => b?.symptom && <li key={i}><b>{b.symptom}</b><br />{b.fix}<Evidence g={g} path={`blockers.${i}`} ev={b.evidence} /></li>)}</ul></section>}
          {!!g.unknowns?.length && <section><h2>What we could not confirm</h2><ul className="list">{g.unknowns.map((u, i) => u?.question && <li key={i}><b>{u.question}</b><br />{u.howToFindOut}</li>)}</ul></section>}
          {!!g.tests?.length && <section><details className="more"><summary><h2>What the agent tested ({g.tests.length})</h2></summary><p className="soft small" style={{ marginBlock: 12 }}>Requests to public endpoints only. It did not sign in, create an account or submit anything.</p><ul className="list">{g.tests.map((t, i) => <li key={i}><b>{t?.name}</b><br />{t?.result}</li>)}</ul></details></section>}
        </div>
      </div>
    </>
  );
}
