import { safeFetch } from "./net";

export type TestResult = { name: string; url: string; result: string; pass: boolean | null };
type Raw = Record<string, unknown>;
type Get = (url: string) => Promise<{ status: number; body: string }>;

export type AuthServer = {
  host: string; url: string;
  authorizationEndpoint: string; tokenEndpoint: string | null; pkceMethods: string[]; scopesSupported: string[];
  registrationEndpoint: string | null; cimdSupported: boolean;
  /** Also true for a login server that we only reached through an MCP server. */
  isMcpHost: boolean;
};
export type ProtectedResource = { host: string; url: string; authorizationServers: string[]; scopesSupported: string[]; isMcpHost: boolean };

const PRM = "/.well-known/oauth-protected-resource";
const words = (x: unknown, max = 12) => (Array.isArray(x) ? x.filter((v): v is string => typeof v === "string").slice(0, max) : []);
const link = (x: unknown) => (typeof x === "string" && x.startsWith("https://") ? x : null);
const isMcp = (u: string) => /\bmcp\b|_mcp/.test(u);
const same = (a: unknown, b: string) => typeof a === "string" && a.replace(/\/$/, "") === b.replace(/\/$/, "");

/** RFC 8414 puts the well-known part before an issuer's path. OpenID Connect puts it after. */
export function metadataUrls(issuer: string) {
  const u = new URL(issuer), path = u.pathname.replace(/\/$/, "");
  return [`${u.origin}/.well-known/oauth-authorization-server${path}`, `${u.origin}${path}/.well-known/openid-configuration`];
}

/** Harmless reads. None of them signs in, creates an account or registers a client. */
export async function discover(hosts: string[], get: Get = safeFetch) {
  const servers: AuthServer[] = [], resources: ProtectedResource[] = [];
  const json = async (url: string): Promise<Raw | null> => {
    try {
      const r = await get(url);
      const m = r.status === 200 ? JSON.parse(r.body) : null;
      return m && typeof m === "object" ? m : null;
    } catch { return null; }
  };
  const readServer = async (issuer: string, viaMcp: boolean, strict: boolean) => {
    const urls = metadataUrls(issuer), docs = await Promise.all(urls.map(json));
    const n = docs.findIndex((m) => link(m?.authorization_endpoint) && (!strict || same(m!.issuer, issuer)));
    if (n < 0) return;
    const m = docs[n]!, host = new URL(issuer).host, reg = link(m.registration_endpoint);
    servers.push({
      host, url: urls[n], authorizationEndpoint: String(m.authorization_endpoint), tokenEndpoint: link(m.token_endpoint),
      pkceMethods: words(m.code_challenge_methods_supported), scopesSupported: words(m.scopes_supported),
      registrationEndpoint: reg, cimdSupported: m.client_id_metadata_document_supported === true,
      isMcpHost: viaMcp || host.startsWith("mcp.") || isMcp(issuer) || isMcp(reg || "") || isMcp(String(m.authorization_endpoint)),
    });
  };
  const probed = new Set([...new Set(hosts.map((h) => h.toLowerCase()))].slice(0, 8));
  await Promise.all([...probed].map(async (host) => {
    const mcpHost = host.startsWith("mcp.");
    const [, ...found] = await Promise.all([
      readServer(`https://${host}`, false, false),
      // MCP servers usually live at /mcp, and RFC 9728 adds that path to the end of the well-known URL.
      ...["", ...(mcpHost ? ["/mcp"] : [])].map(async (p) => ({ url: `https://${host}${PRM}${p}`, m: await json(`https://${host}${PRM}${p}`) })),
    ]);
    const hit = found.find(({ m }) => words(m?.authorization_servers).length && link(m!.resource) && URL.canParse(String(m!.resource)) && new URL(String(m!.resource)).host === host);
    if (!hit) return;
    const authorizationServers = words(hit.m!.authorization_servers);
    const mcp = mcpHost || isMcp(String(hit.m!.resource));
    resources.push({ host, url: hit.url, authorizationServers, scopesSupported: words(hit.m!.scopes_supported), isMcpHost: mcp });
    const issuer = authorizationServers.find((x) => link(x) && URL.canParse(x));
    if (!issuer) return;
    const known = new URL(issuer).host;
    if (probed.has(known)) return;
    probed.add(known);
    await readServer(issuer, mcp, true);
  }));
  return { servers, resources };
}

const MCP_NOTE = " This is the MCP server, which is separate from the main API.";
export const CIMD_LINE = "It advertises Client ID Metadata Documents (CIMD), so clients can connect with a hosted metadata URL without manual registration.";
export const dcrLine = (endpoint: string) => `It advertises client self-registration at ${endpoint}.`;

export function describeDiscovery(s: AuthServer): TestResult {
  return {
    name: `Discovery document on ${s.host}`,
    url: s.url,
    pass: true,
    result: `${s.host} publishes OAuth metadata. Authorize URL ${s.authorizationEndpoint}. Token URL ${s.tokenEndpoint || "not stated"}. PKCE methods: ${s.pkceMethods.join(", ") || "not stated"}. ${s.registrationEndpoint ? dcrLine(s.registrationEndpoint) : "It does not advertise client self-registration."}${s.cimdSupported ? ` ${CIMD_LINE}` : ""}${s.isMcpHost ? MCP_NOTE : ""}`,
  };
}

export const describeResource = (r: ProtectedResource): TestResult => ({
  name: `Protected resource metadata on ${r.host}`,
  url: r.url,
  pass: true,
  result: `${r.host} publishes RFC 9728 Protected Resource Metadata. It names these authorization servers: ${r.authorizationServers.join(", ")}.${r.scopesSupported.length ? ` Scopes include: ${r.scopesSupported.join(", ")}.` : ""}${r.isMcpHost ? MCP_NOTE : ""}`,
});

const FAKE = "authready-check-not-a-real-client";

export async function testAuthorize(authorizeUrl: string): Promise<TestResult> {
  const name = "Authorize URL with a made-up client ID";
  try {
    const u = new URL(authorizeUrl.split("?")[0]);
    u.search = new URLSearchParams({
      client_id: FAKE, response_type: "code", redirect_uri: "https://example.com/callback", scope: "openid", state: "check",
      code_challenge: "E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM", code_challenge_method: "S256",
    }).toString();
    const r = await safeFetch(u.toString());
    const trail = [u.toString(), ...r.hops].join(" ");
    let decoded = "";
    const err = trail.match(/authError=([^&\s]+)/)?.[1];
    if (err) decoded = Buffer.from(decodeURIComponent(err), "base64").toString("latin1");
    const seen = (trail.replace(FAKE, "") + decoded + r.body.slice(0, 60000)).toLowerCase();
    const base = u.origin + u.pathname;
    if (r.status === 404) return { name, url: base, pass: false, result: `${base} returned 404, so this authorize URL is wrong or needs parameters.` };
    if (/invalid_client|unknown_client|unauthorized_client|oauth client was not found|client_id is invalid|invalid client|client.{0,20}not found/.test(seen))
      return { name, url: base, pass: true, result: `${base} is live and rejected a made-up client ID before asking for sign-in.` };
    if (/login|signin|sign-in|sign_in|auth/.test(new URL(r.url).pathname.toLowerCase()) && r.hops.length)
      return { name, url: base, pass: true, result: `${base} is live and sends visitors to sign in before it checks the client ID.` };
    return { name, url: base, pass: r.status < 400 ? true : null, result: `${base} responded with HTTP ${r.status}. The response did not say whether the client ID was checked.` };
  } catch (e) {
    return { name, url: authorizeUrl, pass: null, result: `Could not reach ${authorizeUrl}: ${(e as Error).message}.` };
  }
}

export async function testToken(tokenUrl: string): Promise<TestResult> {
  const name = "Token URL with made-up credentials";
  try {
    const r = await safeFetch(tokenUrl, {
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded", accept: "application/json" },
      body: new URLSearchParams({ grant_type: "authorization_code", code: "not-a-code", client_id: FAKE, client_secret: "none", redirect_uri: "https://example.com/callback" }).toString(),
    });
    const code = r.body.match(/"(?:error|code|error_code)"\s*:\s*"([^"]{2,60})"/)?.[1];
    if (r.status === 404 && !code) return { name, url: tokenUrl, pass: false, result: `${tokenUrl} returned 404, so this token URL looks wrong.` };
    return { name, url: tokenUrl, pass: code || r.status === 401 || r.status === 400 ? true : null, result: `${tokenUrl} is live and answered HTTP ${r.status}${code ? ` with error "${code}"` : ""} to made-up credentials.` };
  } catch (e) {
    return { name, url: tokenUrl, pass: null, result: `Could not reach ${tokenUrl}: ${(e as Error).message}.` };
  }
}

export async function testConsole(consoleUrl: string): Promise<TestResult> {
  const name = "Opened the app console without an account";
  try {
    const r = await safeFetch(consoleUrl);
    const end = new URL(r.url);
    const gated = /login|signin|sign-in|sign_in|auth|sso|account/i.test(end.hostname.split(".")[0] + end.pathname) && r.hops.length > 0;
    if (gated || r.status === 401 || r.status === 403)
      return { name, url: consoleUrl, pass: true, result: `${consoleUrl} stopped the agent at ${gated ? `a sign-in page on ${end.hostname}` : `HTTP ${r.status}`}. A person has to take over here.` };
    return { name, url: consoleUrl, pass: r.status < 400 ? true : false, result: `${consoleUrl} answered HTTP ${r.status} without redirecting to sign-in. The agent did not go further.` };
  } catch (e) {
    return { name, url: consoleUrl, pass: null, result: `Could not reach ${consoleUrl}: ${(e as Error).message}.` };
  }
}
