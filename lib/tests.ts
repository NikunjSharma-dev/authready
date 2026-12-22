import { safeFetch } from "./net";

export type TestResult = { name: string; url: string; result: string; pass: boolean | null };
type Meta = Record<string, unknown>;

/** Harmless checks. None of them signs in, creates an account or registers a client. */
export async function discover(hosts: string[]) {
  const paths = ["/.well-known/oauth-authorization-server", "/.well-known/openid-configuration"];
  const found: { host: string; url: string; meta: Meta }[] = [];
  await Promise.all(
    [...new Set(hosts)].slice(0, 8).map(async (host) => {
      for (const p of paths) {
        try {
          const url = `https://${host}${p}`;
          const r = await safeFetch(url);
          const meta = JSON.parse(r.body) as Meta;
          if (r.status === 200 && meta.authorization_endpoint) return void found.push({ host, url, meta });
        } catch {}
      }
    }),
  );
  return found;
}

export function describeDiscovery(f: { host: string; url: string; meta: Meta }): TestResult {
  const m = f.meta;
  const pkce = Array.isArray(m.code_challenge_methods_supported) ? m.code_challenge_methods_supported.join(", ") : "not stated";
  const reg = m.registration_endpoint
    ? `It advertises client self-registration at ${m.registration_endpoint}.`
    : "It does not advertise client self-registration.";
  const mcp = f.host.startsWith("mcp.") ? " This is the MCP server, which is separate from the main API." : "";
  return {
    name: `Discovery document on ${f.host}`,
    url: f.url,
    pass: true,
    result: `${f.host} publishes OAuth metadata. Authorize URL ${m.authorization_endpoint}. Token URL ${m.token_endpoint}. PKCE methods: ${pkce}. ${reg}${mcp}`,
  };
}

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
