"use client";
import { useState } from "react";
import { COMPOSIO_CALLBACK, connectPy, connectTs, FORWARD_URL, forwardRoute, handoffNotes, LINKS, needsOwnCallback, switchTs, toolkit } from "@/lib/composio";
import { composioLine, mins, waitText } from "@/lib/format";
import type { Guide } from "@/lib/schema";
import { fill, type Yours } from "@/lib/yours";
import { Copy } from "./Guide";

/** Two clocks side by side: when users can connect, and when your own app is ready. */
export function Lanes({ managed, work, wait, waits }: { managed: boolean; work: string; wait: string; waits: boolean }) {
  return (
    <div className="lanes">
      <div><span className="tag">Your users</span><div className="bar">
        {managed ? <><i className="on" style={{ flexGrow: waits ? 6.2 : 1.6 }}>Connect today on Composio&apos;s app</i><i className="own" style={{ flexGrow: 2.4 }}>Reconnect once to yours</i></>
          : <><i className="off" style={{ flexGrow: 1.6 }}>Not yet</i>{waits && <i className="off" style={{ flexGrow: 4.6 }}>Limited until you are approved</i>}<i className="own" style={{ flexGrow: 2.4 }}>Connect to your app</i></>}
      </div></div>
      <div><span className="tag">Your app</span><div className="bar">
        <i className="own" style={{ flexGrow: 1.6 }}>{work}</i>{waits && <i className="late" style={{ flexGrow: 4.6 }}>{wait}</i>}<i className="end" style={{ flexGrow: 2.4 }}>Live, under your name</i>
      </div></div>
    </div>
  );
}

export default function Composio({ g, yours }: { g: Guide; yours: Yours }) {
  const [pick, setPick] = useState("ts");
  const k = toolkit(g), managed = g.composio.status === "managed", waits = g.wait.kind === "review" || g.wait.kind === "partner";
  if (!k) return <section id="composio" className="plan"><h2>Using Composio?</h2><p style={{ maxWidth: 720 }}>{composioLine(g)} <a href={LINKS.catalogue} target="_blank" rel="noreferrer">Check Composio&apos;s list</a></p></section>;
  const own = needsOwnCallback(g), redirect = own ? fill(FORWARD_URL, yours) : COMPOSIO_CALLBACK;
  const outputs = [
    { id: "ts", name: "TypeScript", text: connectTs(k, g.app.name, redirect) },
    { id: "py", name: "Python", text: connectPy(k, g.app.name, redirect) },
    own && { id: "route", name: "Callback route", text: fill(forwardRoute, yours) },
    managed && { id: "switch", name: "Switch users", text: switchTs(k) },
  ].filter((o) => !!o);
  const out = outputs.find((o) => o.id === pick)!;
  const wait = waitText(g.wait);
  return (
    <section id="composio" className="plan">
      <h2>{managed ? waits ? <>Ship today. <em>Switch when you&apos;re approved.</em></> : <>Ship today. <em>Switch when you want your own name.</em></> : <>App ready? <em>Plug it into Composio.</em></>}</h2>
      <p className="lead">{managed ? `Composio already runs a shared ${g.app.name} app. ${waits ? "Let users connect through it now, and take your own app through review in the background." : "Use it from day one, and move to your own app when you need other scopes, your own name or your own rate limits."}` : `Composio has the ${g.app.name} tools but no shared OAuth app, so users can connect only once yours exists. Composio then runs the sign-in, stores the tokens and refreshes them.`}</p>
      <Lanes managed={managed} work={mins(g.handsOn.minMinutes, g.handsOn.maxMinutes)} wait={/^\D*\d/.test(wait) ? `${wait} of review` : g.wait.kind === "partner" ? "Partner approval, time not published" : "Review, time not published"} waits={waits} />
      <div className="val meet"><div><span className="soft">Callback URL to register with {g.app.name}</span><br /><code>{redirect}</code></div><Copy text={redirect} what="callback URL" /></div>
      {own && <p className="hint">Use your own domain here, because Google checks it in review. Your page then forwards to Composio&apos;s callback.</p>}
      <details className="more"><summary>Code and notes for connecting it</summary><div className="split">
        <div>
          <div className="val"><div><span className="soft">Toolkit</span><br /><code>{k.slug}</code></div><Copy text={k.slug} what="toolkit name" /></div>
          <ul className="list notes">{handoffNotes(g).map((n) => <li key={n}>{n}</li>)}</ul>
          <p className="links"><a href={LINKS.dashboard} target="_blank" rel="noreferrer">Create the auth config</a>{k.guide && <a href={k.guide} target="_blank" rel="noreferrer">Composio&apos;s {g.app.name} walkthrough</a>}<a href={k.page} target="_blank" rel="noreferrer">Toolkit docs</a>{managed && <a href={LINKS.move} target="_blank" rel="noreferrer">How to move users</a>}</p>
        </div>
        <div className="pane">
          <div className="pane-top"><div className="picks" role="radiogroup" aria-label="Code to copy">{outputs.map((o) => <label key={o.id}><input className="sr-only" type="radio" name="composio-out" checked={pick === o.id} onChange={() => setPick(o.id)} />{o.name}</label>)}</div><Copy className="btn alt" text={out.text} what={`${out.name} code`}>Copy</Copy></div>
          <pre key={out.id} tabIndex={0} aria-label={out.name}>{out.text}</pre>
          <p className="pane-foot">Follows <a href={LINKS.code} target="_blank" rel="noreferrer">Composio&apos;s docs</a>. We have not run it with a real app, and we never ask for your keys.</p>
        </div>
      </div></details>
    </section>
  );
}
