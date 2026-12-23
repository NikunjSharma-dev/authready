import { COMPOSIO_CALLBACK, connectPy, connectTs, FORWARD_URL, forwardRoute, needsOwnCallback, switchTs, toolkit } from "../lib/composio";
import { agentBrief, authConfig, clientMetadata, clientMetadataUrl, PREFILL, registerCommand, type Inputs } from "../lib/prepare";
import type { Guide } from "../lib/schema";
import { fill, NOBODY, type Yours } from "../lib/yours";

export type Item = { id: string; about: string; note?: string; text: string };

/** Everything the website's Prepare and Composio sections can produce for this guide. */
export function items(g: Guide, i: Inputs, custom: boolean, y: Yours = NOBODY): Item[] {
  const k = toolkit(g), e = g.discoveredMeta || {}, own = needsOwnCallback(g), kit = PREFILL[g.slug.replace(/-live$/, "")], made = kit?.build(i);
  const back = custom ? i.redirect : own ? FORWARD_URL : COMPOSIO_CALLBACK, cfg = authConfig(g, i);
  const host = `Host it at ${clientMetadataUrl(i.redirect)} and use that URL as the client_id.`, creates = "This creates a real client when you run it. We have not run it.";
  const composio = "Follows Composio's docs. We have not run it with a real app.";
  return [
    { id: "task", about: "A complete task for your coding agent", text: agentBrief(g, i) },
    { id: "env", about: "Server config as .env, with unconfirmed values left out", text: cfg.env },
    { id: "json", about: "The same config as JSON", text: cfg.json },
    made && { id: "link", about: `Opens ${g.app.name}'s form already filled in`, note: made.note, text: made.url },
    made?.file && { id: "manifest", about: "App manifest to paste", text: made.file },
    g.automation.route === "cimd" && { id: "metadata", about: "Client metadata file, so no console registration", note: host, text: clientMetadata(i) },
    e.registrationEndpoint && { id: "register", about: "Command that registers the client", note: creates, text: registerCommand(e.registrationEndpoint, i) },
    k && { id: "ts", about: "Connect it to Composio, TypeScript", note: composio, text: connectTs(k, g.app.name, back) },
    k && { id: "py", about: "Connect it to Composio, Python", note: composio, text: connectPy(k, g.app.name, back) },
    k && own && { id: "route", about: "Callback on your domain that forwards to Composio", note: "Google verification needs a callback on your own domain.", text: forwardRoute },
    k && g.composio.status === "managed" && { id: "switch", about: "Move users from Composio's app to yours", note: composio, text: switchTs(k) },
    e.mcpRegistrationEndpoint && { id: "mcp-register", about: `Registers a client with ${g.app.name}'s MCP server only`, note: creates, text: registerCommand(e.mcpRegistrationEndpoint, i) },
  ].filter((x): x is Item => !!x).map((x) => ({ ...x, text: fill(x.text, y) }));
}
