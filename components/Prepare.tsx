"use client";
import { useRef, useState } from "react";
import { COMPOSIO_CALLBACK, needsOwnCallback } from "@/lib/composio";
import { agentBrief, authConfig, clientMetadata, clientMetadataUrl, PREFILL, redirectProblem, registerCommand, ROUTE, splitScopes } from "@/lib/prepare";
import type { Guide } from "@/lib/schema";
import { callback, readDomain, type Yours } from "@/lib/yours";
import { Copy, Evidence, Tick } from "./Guide";

const BACK = [
  { id: "domain", name: "My domain", url: "" },
  { id: "composio", name: "Composio", url: COMPOSIO_CALLBACK },
  { id: "local", name: "Localhost", url: "http://localhost:3000/oauth/callback" },
];

function Scopes({ value, onChange }: { value: string[]; onChange: (v: string[]) => void }) {
  const [text, setText] = useState("");
  const input = useRef<HTMLInputElement>(null);
  const add = (raw: string) => { const next = splitScopes(raw); if (next.length) onChange([...new Set([...value, ...next])]); setText(""); };
  return (
    <div className="field chips" onClick={(e) => e.target === e.currentTarget && input.current?.focus()}>
      {value.map((s) => <span className="chip-x" key={s}>{s}<button type="button" aria-label={`Remove ${s}`} onClick={() => { onChange(value.filter((x) => x !== s)); input.current?.focus(); }}>×</button></span>)}
      <input ref={input} id="scopes" value={text} spellCheck={false} autoCapitalize="off" autoComplete="off" placeholder={value.length ? "Add another" : "Type a scope, then Enter"}
        onChange={(e) => (/[\s,]/.test(e.target.value) ? add(e.target.value) : setText(e.target.value))} onBlur={() => add(text)}
        onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); add(text); } if (e.key === "Backspace" && !text) onChange(value.slice(0, -1)); }} />
    </div>
  );
}

export default function Prepare({ g, yours, onName }: { g: Guide; yours: Yours; onName: (name: string) => void }) {
  const a = g.automation, e = g.discoveredMeta || {};
  const [back, setBack] = useState(0);
  const [typed, setTyped] = useState<string | null>(null);
  const redirect = typed ?? (BACK[back].url || callback(g, yours));
  const [scopes, setScopes] = useState(a.starterScopes);
  const [pick, setPick] = useState("");
  const [json, setJson] = useState(false);
  const i = { name: yours.name.trim() || "My agent", redirect: redirect.trim(), scopes };
  const example = redirect.includes("YOUR_DOMAIN");
  const problem = redirectProblem(i.redirect, { name: g.app.name, slug: g.slug.replace(/-live$/, "") });
  const hint = example ? "Add your domain under Make it yours, or type the full URL here." : problem || (back === 1 ? needsOwnCallback(g) ? "Fine for testing. If you will submit for Google verification, use a callback on your own domain that forwards to Composio. The code is in the Composio section above, under Code and notes." : "Composio receives the user and stores the tokens for you." : readDomain(yours.domain) && typed === null ? "This is the URL your steps say to register. It must match your code exactly." : "This must match your code exactly.");
  const kit = PREFILL[g.slug.replace(/-live$/, "")];
  const made = kit?.build(i);
  const odd = kit?.scope ? scopes.filter((s) => !kit.scope!.test(s)) : [];
  const brief = agentBrief(g, i);
  const config = authConfig(g, i);
  const hosting = `Host this file at ${clientMetadataUrl(i.redirect)} and pass that URL as client_id in your server's OAuth flow with PKCE. Some providers require more fields, so check their docs.`;
  const calling = "The agent found this endpoint but did not call it, because the command creates a real client. The server may still refuse some redirect URLs.";
  const mcpOnly = `This connects to ${g.app.name}'s MCP server only, not the main API. `;
  // What the login server advertises is not always what the docs describe. The documented route comes first.
  const cimd = a.route === "cimd" || !!e.cimdSupported;
  const sameServer = !!e.mcpRegistrationEndpoint && e.mcpRegistrationEndpoint === e.registrationEndpoint;
  const untested = `Untested shortcut. The login server advertises this, but the docs describe ${a.route === "console_only" ? "a console app" : "a different route"}. `;
  const metadata = cimd && { id: "cimd", name: "Client metadata", note: (a.route === "cimd" ? "" : untested) + hosting, text: clientMetadata(i) };
  const register = e.registrationEndpoint && { id: "dcr", name: "Registration command", note: (a.route === "dcr" ? "" : untested) + calling, text: registerCommand(e.registrationEndpoint, i) };
  const outputs = [
    a.route === "cimd" && metadata,
    a.route === "dcr" && register,
    made?.file && { id: "manifest", name: "Manifest", note: "Paste this if the filled-in link does not open.", text: made.file },
    { id: "config", name: "Server config", note: "For your backend or a custom auth config in Composio. We leave out any value we could not confirm.", text: json ? config.json : config.env },
    { id: "task", name: "Coding agent task", note: "Everything your coding agent needs to build the connection.", text: brief },
    a.route !== "cimd" && metadata,
    a.route !== "dcr" && register,
    e.mcpCimdSupported && !cimd && { id: "mcp-cimd", name: "MCP metadata", note: mcpOnly + hosting, text: clientMetadata({ ...i, scopes: [] }) },
    e.mcpRegistrationEndpoint && !sameServer && { id: "mcp-dcr", name: "MCP registration", note: mcpOnly + calling, text: registerCommand(e.mcpRegistrationEndpoint, i) },
  ].filter((o) => !!o);
  const out = outputs.find((o) => o.id === pick) || outputs[0];
  return (
    <section id="prepare" className="prepare">
      <h2 style={{ marginBottom: 10 }}>Get it ready <em>before you sign in</em></h2>
      <div style={{ maxWidth: 720 }}><b>{ROUTE[a.route]}. </b>{a.summary.text}<Evidence g={g} path="automation" ev={a.summary.evidence} />{a.docUrl && <> <a href={a.docUrl} target="_blank" rel="noreferrer">Read the provider&apos;s page</a></>}</div>
      <div className="fields">
        <div><label className="lab" htmlFor="app-name">App name</label><input id="app-name" aria-label="App name for this config" className="field" value={yours.name} placeholder="My agent" maxLength={35} onChange={(x) => onName(x.target.value)} /></div>
        <div><div className="lab-row"><label className="lab" htmlFor="scopes">Scopes</label>{scopes.length > 0 && <Copy text={scopes.join(a.scopeSeparator || " ")}>Copy scopes</Copy>}</div><Scopes value={scopes} onChange={setScopes} />{odd.length > 0 && <p className="hint" role="status">{odd.join(", ")} {odd.length > 1 ? "do" : "does"} not look like a {g.app.name} scope.</p>}</div>
        <div className="wide">
          <div className="lab-row"><span className="lab" id="back">Where do users return after they approve?</span><Copy text={i.redirect}>Copy URL</Copy></div>
          <div className="seg" role="radiogroup" aria-labelledby="back" style={{ "--at": back } as React.CSSProperties}>{BACK.map((b, n) => <label key={b.id}><input className="sr-only" type="radio" name="back" checked={back === n} onChange={() => { setBack(n); setTyped(null); }} />{b.name}</label>)}</div>
          <div className="with-tick"><input className="field" aria-label="Redirect URL" aria-describedby="redirect-help" value={redirect} spellCheck={false} inputMode="url" onChange={(x) => { setTyped(x.target.value); if (back) setBack(0); }} /><Tick on={!example && !problem} /></div>
          <p id="redirect-help" className="hint" key={hint}>{hint}</p>
        </div>
      </div>
      {made && <><div className="actions">{example ? <button type="button" className="btn" disabled>Add your domain to open {g.app.name}</button> : <a className="btn" href={made.url} target="_blank" rel="noreferrer">Open {g.app.name} with this filled in</a>}</div><p className="hint" style={{ maxWidth: 720 }}>{made.note}</p></>}
      <div className="out">
        <div className="picks" role="radiogroup" aria-label="What to copy">{outputs.map((o) => <label key={o.id}><input className="sr-only" type="radio" name="out" checked={out.id === o.id} onChange={() => setPick(o.id)} />{o.name}</label>)}</div>
        <div className="pane" key={out.id}>
          <div className="pane-top"><p>{out.note}</p>
            {out.id === "config" && <div className="picks" role="radiogroup" aria-label="Format">{[".env", "JSON"].map((f, n) => <label key={f}><input className="sr-only" type="radio" name="format" checked={json === !!n} onChange={() => setJson(!!n)} />{f}</label>)}</div>}
            <Copy className="btn alt" text={out.text} what={out.name}>Copy</Copy>
          </div>
          <pre tabIndex={0} aria-label={out.name}>{out.text}</pre>
        </div>
      </div>
      {e.mcpCimdSupported && !cimd && !sameServer && <p className="hint">Only need the MCP server? {g.app.name}&apos;s MCP server supports Client ID Metadata Documents, so it needs no console registration. That is separate from the main API.</p>}
    </section>
  );
}
