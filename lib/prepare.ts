import { COMPOSIO_CALLBACK, connectTs, LINKS, toolkit } from "./composio";
import type { Guide } from "./schema";

export type Inputs = { name: string; redirect: string; scopes: string[] };

export const ROUTE = {
  cimd: "CIMD supported. Host a static JSON file, with no console registration",
  dcr: "An agent can register the app itself",
  manifest: "You can skip most of the form",
  api_cli: "An API or command line can create it",
  console_only: "A person has to create it in the console",
} as const;

export const splitScopes = (s: string) => [...new Set(s.split(/[\s,]+/).filter(Boolean))];

/** Only formats we read in the provider's own docs. Other providers never get a guessed manifest. */
export const PREFILL: Record<string, { doc: string; scope?: RegExp; httpsOnly?: boolean; build: (i: Inputs) => { url: string; file?: string; note: string } }> = {
  // https://docs.slack.dev/app-manifests and /reference/app-manifest
  slack: {
    doc: "https://docs.slack.dev/app-manifests",
    // https://docs.slack.dev/authentication/installing-with-oauth: "The redirect_uri must use HTTPS."
    httpsOnly: true,
    scope: /^([a-z_.]+(:[a-z_.]+)+|commands|incoming-webhook)$/,
    build: ({ name, redirect, scopes }) => {
      const manifest = {
        display_information: { name: name.slice(0, 35) },
        features: { bot_user: { display_name: name.slice(0, 80), always_online: false } },
        oauth_config: { redirect_urls: [redirect], scopes: { bot: scopes } },
      };
      return { url: `https://api.slack.com/apps?new_app=1&manifest_json=${encodeURIComponent(JSON.stringify(manifest))}`, file: JSON.stringify(manifest, null, 2), note: "Pick a workspace, check the summary and press Create. The scopes are bot scopes." };
    },
  },
  // https://linear.app/developers/oauth-app-manifests
  linear: {
    doc: "https://linear.app/developers/oauth-app-manifests",
    build: ({ name, redirect }) => ({
      url: `https://linear.app/settings/api/applications/new?${new URLSearchParams({ distribution: "public", "oauth.client_name": name, "oauth.redirect_uris": redirect, "oauth.grant_types": "authorization_code" })}`,
      note: "Add your company name and homepage, then create the app. Linear asks for scopes in the authorize request, not here. The app name cannot contain the word Linear.",
    }),
  },
};

export function redirectProblem(raw: string, app?: { name: string; slug: string }) {
  let u: URL;
  try { u = new URL(raw); } catch { return "Enter a full URL, starting with https://"; }
  if (u.protocol === "https:") return "";
  if (app && PREFILL[app.slug]?.httpsOnly) return `${app.name} accepts only https here. For local tests, use a tunnel that gives you an https address.`;
  if (u.protocol === "http:" && ["localhost", "127.0.0.1"].includes(u.hostname)) return "Fine for local tests with many providers, but some accept only https.";
  return "Most providers accept only https here.";
}

const quote = (s: string) => `'${s.replace(/'/g, `'\\''`)}'`;
/** Dynamic client registration, RFC 7591. We show the command and never run it, because it creates a record. */
export const registerCommand = (endpoint: string, i: Inputs) =>
  `curl -X POST ${quote(endpoint)} \\\n  -H 'content-type: application/json' \\\n  -d ${quote(JSON.stringify({ client_name: i.name, redirect_uris: [i.redirect], grant_types: ["authorization_code", "refresh_token"], response_types: ["code"], token_endpoint_auth_method: "none" }))}`;

/** Uses your domain when the redirect URL is on it. A local or Composio callback says nothing about where you can host a file. */
export function clientMetadataUrl(redirect: string) {
  const u = URL.canParse(redirect) ? new URL(redirect) : null;
  const yours = u?.protocol === "https:" && !redirect.startsWith(COMPOSIO_CALLBACK) && !/your_domain/i.test(u.host);
  return `${yours ? u.origin : "https://YOUR_DOMAIN"}/oauth/client-metadata.json`;
}
export const clientMetadata = (i: Inputs) => JSON.stringify({
  client_id: clientMetadataUrl(i.redirect), client_name: i.name, redirect_uris: [i.redirect], ...(i.scopes.length ? { scope: i.scopes.join(" ") } : {}),
  grant_types: ["authorization_code", "refresh_token"], response_types: ["code"], token_endpoint_auth_method: "none",
}, null, 2);

/** The prefix used in every config, task and code sample, so two providers never share a variable. */
const envKey = (g: Pick<Guide, "app" | "slug" | "composio">) => toolkit(g)?.env || g.slug.replace(/-live$/, "").replace(/-/g, "_").replace(/^(?=\d)/, "_").toUpperCase();
/** What the provider's docs warn about, without anything we could not check. */
const checked = (g: Pick<Guide, "gotchas" | "labels">) => g.gotchas.filter((_, n) => ["documented", "tested"].includes(g.labels[`gotchas.${n}`])).map((c) => c.text);
/** Some providers make PKCE a one-way switch, so a checked warning beats the usual advice. */
const pkceWarning = (g: Pick<Guide, "gotchas" | "labels">) => checked(g).some((x) => /PKCE/.test(x));

/** Settings for a server-side OAuth broker. A value we could not confirm is commented out or omitted, never guessed. */
export function authConfig(g: Pick<Guide, "app" | "slug" | "composio" | "automation" | "discoveredMeta" | "gotchas" | "labels">, i: Inputs) {
  const K = envKey(g);
  const m = g.discoveredMeta || {}, cimd = g.automation.route === "cimd";
  const pkce = m.pkceMethods?.includes("S256") ? "S256" : m.pkceMethods?.[0];
  const line = (k: string, v?: string) => (v ? `${k}=${v}` : `# ${k}=  (not confirmed, check the provider's docs)`);
  const env = [
    `# OAuth config for ${g.app.name}. Keep it on the server, never in an LLM prompt.`,
    line(`${K}_AUTHORIZE_URL`, m.authorizeUrl), line(`${K}_TOKEN_URL`, m.tokenUrl), !pkce && pkceWarning(g) ? `# ${K}_PKCE_METHOD=  (hard to undo with this provider, so read the guide first)` : line(`${K}_PKCE_METHOD`, pkce),
    `${K}_REDIRECT_URI=${i.redirect}`, `${K}_SCOPES=${JSON.stringify(i.scopes.join(g.automation.scopeSeparator || " "))}`,
    ...(cimd ? ["# The client ID is the URL of your hosted metadata file. There is no secret.", `${K}_CLIENT_ID=${clientMetadataUrl(i.redirect)}`] : ["# Fill in after you create the app:", `${K}_CLIENT_ID=`, `${K}_CLIENT_SECRET=`]),
  ].join("\n");
  const json = JSON.stringify({ authorize_url: m.authorizeUrl, token_url: m.tokenUrl, pkce_method: pkce, redirect_uri: i.redirect, scopes: i.scopes, client_id: cimd ? clientMetadataUrl(i.redirect) : "", ...(cimd ? {} : { client_secret: "" }) }, null, 2);
  return { env, json };
}

/** A complete task for a coding agent, built from checked facts instead of a model's summary. */
export function agentBrief(g: Pick<Guide, "app" | "slug" | "discoveredMeta" | "gotchas" | "labels" | "automation" | "composio">, i: Inputs) {
  const kit = toolkit(g), key = envKey(g);
  const e = g.discoveredMeta || {}, cimd = g.automation.route === "cimd";
  const facts = checked(g).map((x) => `- ${x}`);
  const composio = i.redirect.startsWith(COMPOSIO_CALLBACK);
  const warned = pkceWarning(g), pkce = warned ? "Do not turn on PKCE until you have read the facts below and asked me." : "Use PKCE if it is supported.";
  return `Add "Connect ${g.app.name}" to this project with OAuth 2.0. ${cimd ? "This provider accepts a hosted client metadata URL as the client ID, so nobody has to register an app." : "I will create the OAuth app in the provider's console."} You do everything else.

Values
- Redirect URI: ${i.redirect}
- Scopes: ${i.scopes.join(g.automation.scopeSeparator || " ") || "ask me which features we need, then choose the narrowest scopes"}
- Authorize URL: ${e.authorizeUrl || "look it up in the provider's docs"}
- Token URL: ${e.tokenUrl || "look it up in the provider's docs"}
- PKCE: ${e.pkceMethods?.length ? `supported (${e.pkceMethods.join(", ")})` : warned ? "read the facts below first" : "check the provider's docs"}

Do this
1. ${cimd ? `Serve this file at ${clientMetadataUrl(i.redirect)} and use that URL as the client ID. Check the provider's docs for extra required fields.\n${clientMetadata(i)}` : `Add ${key}_CLIENT_ID and ${key}_CLIENT_SECRET to .env.example with empty values. Check that .env files are ignored by git.`}
${composio
    ? `2. The redirect URI belongs to Composio, so do not write a callback route or store tokens. Prepare a Composio auth config for this toolkit that uses ${cimd ? "that client ID" : "those two variables"} and the redirect URI above.\n3. Add a button that starts the Composio connection for the signed-in user, and handle a failed or cancelled connection.${kit && !cimd ? `\n   Start from this code, which follows ${LINKS.code}:\n\n${connectTs(kit, i.name, i.redirect)}` : ""}`
    : `2. Write the start route. Send a random state value and check it on return. ${pkce}\n3. Write the callback route at the path of the redirect URI. Exchange the code on the server, then store tokens encrypted, per user.\n4. Handle refresh, a revoked token and a user who presses Cancel.`}

Facts from the provider's docs
${facts.join("\n") || "- None checked. Read the docs before you rely on token lifetimes or limits."}

Stop and ask me
- ${cimd ? "Before you deploy the metadata file to my domain." : "When the code is ready and you need the client ID and secret. I will put them in .env myself."}
- At any sign-in, payment, legal term, identity check or review submission.
Never print, log or commit a secret.`;
}
