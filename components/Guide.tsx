"use client";
import { useEffect, useState } from "react";
import { composioLine, LABEL, LEVEL, mins, OWNER, waitText } from "@/lib/format";
import type { Guide, Label } from "@/lib/schema";

type Deep<T> = T extends (infer U)[] ? (Deep<U> | undefined)[] : T extends object ? { [K in keyof T]?: Deep<T[K]> } : T;
export type PartialGuide = Deep<Guide>;
type Ev = Deep<{ source: string; quote: string }[]>;
const web = (u?: string) => (u && /^https?:\/\//.test(u) ? u : undefined);

export function Copy({ text, children = "Copy", className = "copy" }: { text: string; children?: React.ReactNode; className?: string }) {
  const [state, set] = useState("");
  return (
    <button type="button" className={className} onClick={async () => {
      try { await navigator.clipboard.writeText(text); set("Copied"); } catch { set("Copy failed"); }
      setTimeout(() => set(""), 1600);
    }}><span aria-live="polite">{state || children}</span></button>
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
      <li key={i}>{name === "prerequisites" && (c as { blocker?: boolean }).blocker && <b style={{ color: "var(--pink)" }}>Can block you. </b>}{c.text}<Evidence g={g} path={`${name}.${i}`} ev={c.evidence} /></li>
    ))}</ul></section>
  );
}

export default function GuideView({ g, live = false, children }: { g: PartialGuide; live?: boolean; children?: React.ReactNode }) {
  const key = `authready:${g.slug}`;
  const [done, setDone] = useState<number[]>([]);
  useEffect(() => {
    if (live) return;
    // Ticks live in the browser, so they can only be read after hydration.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    try { setDone(JSON.parse(localStorage.getItem(key) || "[]")); } catch {}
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
  const Head = live ? "div" : "header";
  return (
    <>
      <Head className={live ? "" : "ice"}>
        <div className={live ? "" : "wrap"} style={{ paddingBlock: live ? 0 : "28px 40px" }}>
          <h1 style={{ fontSize: live ? 32 : "clamp(34px, 5vw, 52px)" }}>{g.app?.name} OAuth app</h1>
          <p style={{ fontSize: 19, maxWidth: 720, marginTop: 14 }}>{g.headline}</p>
          {children}
          <dl className="verdict">
            <div><dt>Getting it approved</dt><dd><p className="big" style={{ color: "var(--ink)" }}>{d?.launch ? LEVEL[d.launch] : "…"}</p><p>{d?.testing ? `${LEVEL[d.testing]} to test with first users` : ""}</p></dd></div>
            <div><dt>Your hands-on work</dt><dd><p className="big" style={{ color: "var(--ink)" }}>{h?.minMinutes != null && h.maxMinutes != null ? mins(h.minMinutes, h.maxMinutes) : "…"}</p><p>Our estimate</p></dd></div>
            <div><dt>Waiting on {g.app?.name || "them"}</dt><dd><p className="big" style={{ color: "var(--ink)" }}>{waitText(w as Guide["wait"])}</p><p>{w?.maxDays != null && g.labels && !g.labels["wait.documented"] ? "Developer reports only, not official. " : ""}{w?.kind === "partner" ? "Needs partner or business approval" : w?.kind === "review" ? "Review before full launch" : w?.kind === "none" ? "No review found for this route" : w?.kind === "unknown" ? "We found no clear answer" : ""}</p></dd></div>
            <div><dt>An agent can help with</dt><dd><p className="big" style={{ color: "var(--ink)" }}>{work.length ? `${agentish} of ${work.length} steps` : "…"}</p><p>{work.length ? `${work.filter((s) => s?.owner === "agent").length} on its own, the rest with you` : ""}</p></dd></div>
          </dl>
          {steps.length > 1 && <>
            <div className="track" role="img" aria-label={`Order of work: ${steps.map((s, i) => `${i + 1} ${s?.owner ? OWNER[s.owner as keyof typeof OWNER] : ""}`).join(", ")}`}>
              {steps.map((s, i) => <div key={i} className={s?.owner || ""} title={`${i + 1}. ${s?.title}`} style={{ flexGrow: s?.owner === "provider" ? 5 : Math.min(4, 1 + (s?.minutes || 0) / 40) }}>{s?.owner === "provider" ? "Wait" : i + 1}</div>)}
            </div>
            <div className="key"><span><i style={{ background: "#1d7f9f" }} />Agent</span><span><i style={{ background: "#12536a" }} />Agent + you</span><span><i style={{ background: "var(--ink)" }} />You</span><span><i style={{ background: "var(--wait)" }} />Waiting on the provider</span><span>Numbers match the steps below. Widths are rough.</span></div>
          </>}
        </div>
      </Head>
      {g.startHere && <div className="start" style={live ? { borderRadius: 8, marginTop: 28 } : undefined}><div className="wrap"><b>Start here</b><p>{g.startHere}</p>{web(g.consoleUrl || undefined) && <a className="btn" style={{ background: "#fff", color: "var(--ink)" }} href={web(g.consoleUrl!)} target="_blank" rel="noreferrer">Open the console</a>}</div></div>}

      <div className={live ? "" : "wrap"}>
        <div className="band cols">
          {g.needOwnApp?.text && <section><h2>Do you need your own app?</h2><div>{g.needOwnApp.text}<Evidence g={g} path="needOwnApp" ev={g.needOwnApp.evidence} /></div>{g.composio?.status && <p style={{ marginTop: 12 }}>{composioLine(g as Guide)} <a href="https://docs.composio.dev/toolkits/managed-auth" target="_blank" rel="noreferrer">Composio&apos;s list</a></p>}</section>}
          {g.beforeApproval?.text && <section><h2>What works before approval</h2><div>{g.beforeApproval.text}<Evidence g={g} path="beforeApproval" ev={g.beforeApproval.evidence} /></div>
            {(w?.documented?.text || w?.reported?.text) && <ul className="list" style={{ marginTop: 16 }}>{w?.documented?.text && <li><b>Review time, per the provider. </b>{w.documented.text}<Evidence g={g} path="wait.documented" ev={w.documented.evidence} /></li>}{w?.reported?.text && <li><b>Review time, per developers. </b>{w.reported.text}<Evidence g={g} path="wait.reported" ev={w.reported.evidence} /></li>}</ul>}
          </section>}
        </div>

        {!!steps.length && <section id="steps" style={{ paddingBottom: 48 }}>
          <h2>Steps{!live && done.length > 0 && <span className="soft" style={{ fontSize: 16, marginLeft: 12 }}>{done.filter((i) => i < steps.length).length} of {steps.length} done</span>}</h2>
          {steps.map((s, i) => s && <article key={i} className={`step ${done.includes(i) ? "done" : ""}`}>
            <input type="checkbox" aria-label={`Mark step ${i + 1} done`} checked={done.includes(i)} disabled={live} onChange={() => toggle(i)} />
            <div className="who">{s.owner ? OWNER[s.owner as keyof typeof OWNER] : ""}<span>{s.minutes ? `about ${s.minutes} min` : s.owner === "provider" ? "waiting" : ""}</span></div>
            <div className="body">
              <h3>{i + 1}. {s.title}</h3>
              <div>{s.detail}<Evidence g={g} path={`steps.${i}`} ev={s.evidence} /></div>
              {s.ownerWhy && <p className="soft small">{s.ownerWhy}</p>}
              {s.values?.map((v, j) => v?.value && <div className="val" key={j}><div><span className="soft">{v.label}</span><br /><code>{v.value}</code></div><Copy text={v.value} /></div>)}
              {s.agentPrompt && <details className="prompt"><summary>Prompt for your coding agent</summary><pre>{s.agentPrompt}</pre><Copy text={s.agentPrompt}>Copy prompt</Copy></details>}
            </div>
          </article>)}
        </section>}

        <div className="cols" style={{ paddingBottom: 48 }}>
          <Claims g={g} name="prerequisites" title="Have these ready" />
          <Claims g={g} name="approvalChecklist" title="What reviewers ask for" />
          <Claims g={g} name="gotchas" title="Watch out for" />
          {!!g.blockers?.length && <section><h2>If you get stuck</h2><ul className="list">{g.blockers.map((b, i) => b?.symptom && <li key={i}><b>{b.symptom}</b><br />{b.fix}<Evidence g={g} path={`blockers.${i}`} ev={b.evidence} /></li>)}</ul></section>}
          {!!g.unknowns?.length && <section><h2>What we could not confirm</h2><ul className="list">{g.unknowns.map((u, i) => u?.question && <li key={i}><b>{u.question}</b><br />{u.howToFindOut}</li>)}</ul></section>}
          {!!g.tests?.length && <section><h2>What the agent tested</h2><p className="soft small" style={{ marginBottom: 12 }}>Requests to public endpoints only. It did not sign in, create an account or submit anything.</p><ul className="list">{g.tests.map((t, i) => <li key={i}><b>{t?.name}</b><br />{t?.result}</li>)}</ul></section>}
        </div>
      </div>
    </>
  );
}
