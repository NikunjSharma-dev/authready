import { lookup as dns } from "node:dns";
import { lookup } from "node:dns/promises";
import { request } from "node:https";
import { isIP, type LookupFunction } from "node:net";
import { createBrotliDecompress, createGunzip, createInflate } from "node:zlib";

const UA = "Mozilla/5.0 (compatible; AuthReady-research/1.0)";

function privateIp(ip: string) {
  if (ip.includes(":")) return !/^[23]/.test(ip); // only global unicast IPv6
  const [a, b] = ip.split(".").map(Number);
  return (
    a === 0 || a === 10 || a === 127 || a >= 224 ||
    (a === 100 && b >= 64 && b < 128) || (a === 169 && b === 254) ||
    (a === 172 && b >= 16 && b < 32) || (a === 192 && (b === 168 || b === 0)) || (a === 198 && (b === 18 || b === 19))
  );
}

/** Visitors choose the app, so every outbound URL is treated as hostile. */
export async function assertPublic(raw: string) {
  const u = new URL(raw);
  if (u.protocol !== "https:" || u.username || (u.port && u.port !== "443")) throw new Error("Only public https URLs");
  if (isIP(u.hostname.replace(/[[\]]/g, "")) || !u.hostname.includes(".")) throw new Error("Not a public host");
  const ips = await lookup(u.hostname, { all: true });
  if (!ips.length || ips.some((i) => privateIp(i.address))) throw new Error("Not a public host");
  return u;
}

async function readCapped(res: Response, cap = 400_000) {
  if (!res.body) return "";
  const reader = res.body.getReader();
  const chunks: Uint8Array[] = [];
  let n = 0;
  while (n < cap) {
    const { done, value } = await reader.read();
    if (done) break;
    chunks.push(value);
    n += value.length;
  }
  reader.cancel().catch(() => {});
  return Buffer.concat(chunks).toString("utf8").slice(0, cap);
}

/** Checks the address at the moment of connecting, so a name cannot point somewhere public first and somewhere private after. */
const publicOnly: LookupFunction = (host, opts, done) =>
  dns(host, { ...opts, all: true }, (err, ips) => {
    if (err) return done(err, "", 4);
    if (!ips.length || ips.some((i) => privateIp(i.address))) return done(new Error("Not a public host"), "", 4);
    if (opts.all) return done(null, ips);
    done(null, ips[0].address, ips[0].family);
  });
type Init = { method?: string; headers?: Record<string, string>; body?: string };
function send(u: URL, init: Init, cap = 400_000) {
  return new Promise<{ status: number; headers: Record<string, string | string[] | undefined>; body: string }>((done, fail) => {
    const req = request(u, { method: init.method || "GET", headers: { accept: "*/*", "accept-encoding": "gzip, deflate, br", ...init.headers, ...(init.body ? { "content-length": String(Buffer.byteLength(init.body)) } : {}) }, lookup: publicOnly, signal: AbortSignal.timeout(9000) }, (res) => {
      const how = { gzip: createGunzip, "x-gzip": createGunzip, deflate: createInflate, br: createBrotliDecompress }[String(res.headers["content-encoding"] || "").toLowerCase()];
      const from = how ? res.pipe(how()) : res, chunks: Buffer[] = [];
      let n = 0;
      const end = () => { done({ status: res.statusCode || 0, headers: res.headers, body: Buffer.concat(chunks).toString("utf8").slice(0, cap) }); req.destroy(); };
      from.on("data", (c: Buffer) => { chunks.push(c); n += c.length; if (n >= cap) end(); });
      from.on("end", end); from.on("error", fail); res.on("error", fail);
    });
    req.on("error", fail);
    req.end(init.body);
  });
}

/** Fetch without auto-redirects so each hop is checked. Returns the hops too. */
export async function safeFetch(raw: string, init: Init = {}, maxHops = 4) {
  const hops: string[] = [];
  let url = raw;
  for (let i = 0; ; i++) {
    const u = await assertPublic(url);
    const res = await send(u, { ...init, headers: { "user-agent": UA, ...init.headers } });
    const loc = String(res.headers.location || "");
    if (res.status >= 300 && res.status < 400 && loc && i < maxHops && init.method !== "POST") {
      url = new URL(loc, u).toString();
      hops.push(url);
      continue;
    }
    return { status: res.status, url: u.toString(), hops, body: res.body, type: String(res.headers["content-type"] || "") };
  }
}

export type Hit = { title: string; url: string; text: string };

/** Exa's hosted MCP endpoint answers without a key (rate limited). EXA_API_KEY raises the limit. */
let queue: Promise<unknown> = Promise.resolve();
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** The free tier allows about three requests a second, so starts are spaced out and 429s retried. */
export async function search(query: string, n = 5): Promise<Hit[]> {
  for (let i = 0; ; i++) {
    const turn = queue.then(() => sleep(process.env.EXA_API_KEY ? 60 : 420));
    queue = turn;
    await turn;
    try {
      return await searchOnce(query, n);
    } catch (e) {
      if (i >= 4) throw e;
      await sleep(700 * 2 ** i + Math.random() * 500);
    }
  }
}

async function searchOnce(query: string, n: number): Promise<Hit[]> {
  const key = process.env.EXA_API_KEY;
  const res = await fetch("https://mcp.exa.ai/mcp" + (key ? `?exaApiKey=${encodeURIComponent(key)}` : ""), {
    method: "POST",
    headers: { "content-type": "application/json", accept: "application/json, text/event-stream" },
    body: JSON.stringify({
      jsonrpc: "2.0", id: 1, method: "tools/call",
      params: { name: "web_search_exa", arguments: { query, numResults: n } },
    }),
    signal: AbortSignal.timeout(20000),
  });
  if (!res.ok) throw new Error(`search ${res.status}`);
  const raw = await res.text();
  const line = raw.split("\n").find((l) => l.startsWith("data:"));
  const json = JSON.parse(line ? line.slice(5) : raw);
  if (json.error || json.result?.isError) throw new Error("search failed");
  const text: string = (json.result?.content || []).map((c: { text?: string }) => c.text || "").join("\n");
  return text
    .split(/(?=^Title: )/m)
    .map((b) => ({
      title: b.match(/^Title: (.*)/)?.[1]?.trim() || "",
      url: b.match(/^URL: (\S+)/m)?.[1] || "",
      text: b.split(/^(?:Highlights|Text):\s*/m)[1]?.trim() || "",
    }))
    .filter((h) => h.url.startsWith("http"));
}

/** Read a page as markdown through Jina Reader, falling back to a plain fetch. */
export async function readPage(url: string): Promise<{ title: string; text: string }> {
  await assertPublic(url);
  try {
    const key = process.env.JINA_API_KEY;
    const res = await fetch("https://r.jina.ai/" + url, {
      headers: { "x-timeout": "14", ...(key ? { authorization: `Bearer ${key}` } : {}) },
      signal: AbortSignal.timeout(18000),
    });
    const body = await readCapped(res);
    const text = body.split("Markdown Content:")[1]?.trim() || "";
    const bad = /Target URL returned error|Just a moment|Verify you are human|Access Denied/i.test(body.slice(0, 1200));
    const published = body.match(/^Published Time: (\d{4}-\d{2})/m)?.[1];
    if (res.ok && !bad && text.length > 400) return { title: body.match(/^Title: (.*)/m)?.[1] || url, text: (published ? `Page published ${published}\n\n` : "") + text };
  } catch {}
  const r = await safeFetch(url);
  if (r.status !== 200) throw new Error(`HTTP ${r.status}`);
  const text = r.body
    .replace(/<(script|style|svg|nav|footer)[\s\S]*?<\/\1>/gi, " ")
    .replace(/<\/(p|li|h\d|tr|div)>/gi, "\n")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#x?27;|&#39;/g, "'")
    .replace(/[ \t]+/g, " ").replace(/\n\s*\n+/g, "\n");
  if (text.trim().length < 400) throw new Error("Page came back empty");
  return { title: r.body.match(/<title[^>]*>([^<]*)/i)?.[1]?.trim() || url, text };
}
