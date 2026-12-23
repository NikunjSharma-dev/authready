import type { Loaded } from "./evidence";

export type Lead = { source: string; quote: string; route: "cimd" | "dcr" | "manifest" | "api_cli" };
const APP = /\b(creat\w*|new|register\w*|configur\w*|defin\w*|scaffold\w*|set up)\s+(?!(?:an?|the|your)\s+manifest)(?:[\w'’-]+,?\s+){0,5}apps?\b|\bapps?\b[^.]{0,40}\b(created|configured|defined)\b/i;
/** Tools such as Zoho's zet make a widget or a web page project, not an OAuth client. */
const WIDGET = /\b(widgets?|web ?apps?|boilerplate|project (folder|directory|structure)|zet)\b/i;
const HOW = { manifest: /\bmanifests?\b/i, api_cli: /\bCLI\b|command[- ]line|\bAPIs?\b/, cimd: /client[ _-]?id metadata documents?|client_id_metadata_document|\bCIMD\b|\bclient_id\b[^.]{0,60}\bURL\b[^.]{0,50}\bclient metadata\b/i, dcr: /dynamic(ally)?\s+(client\s+)?regist|registration_endpoint|RFC ?7591/i } as const;

/** A route needs a quote that says an app is made that way. Scaffolding code or describing a listing is something else. */
export const provesRoute = (route: keyof typeof HOW, quote: string) =>
  HOW[route].test(quote) && (route === "cimd" || route === "dcr" ? !/\bMCP\b|model context protocol|\bnot\b|n't\b|n’t\b|\bunsupported\b/i.test(quote) : APP.test(quote) && !(route === "api_cli" && WIDGET.test(quote)));

/**
 * Do the main API's own docs tell developers to register an app and take a client secret? Then the docs win over live metadata:
 * a login server can advertise registration that was only meant for MCP clients.
 */
export const docsUseConsole = (sources: Loaded[]) =>
  sources.some((s) => s.kind === "official" && !/\bmcp\b/i.test(`${s.url} ${s.title}`) && /client[ _-]?secret/i.test(s.text) &&
    /\b(regist\w+|creat\w+|add)\b[^.\n]{0,50}\b(app|apps|application|integration|oauth client)\b/i.test(s.text));

/** Small models overlook shortcuts, so code picks out official sentences that say an app can be made without the form. */
export function shortcuts(sources: Loaded[]): Lead[] {
  const out: Lead[] = [];
  for (const s of sources) {
    if (s.kind !== "official") continue;
    const plain = s.text.replace(/!\[[^\]]*\]\([^)]*\)/g, " ").replace(/\[([^\]]*)\]\([^)]*\)/g, "$1").replace(/[*`]+/g, "");
    const mcp = /\bmcp\b/i.test(`${s.url} ${s.title}`);
    let n = 0;
    for (const raw of plain.split(/(?<=[.!?])\s+|\n+/)) {
      const quote = raw.replace(/^[\s#>|*-]+/, "").trim(), words = quote.split(/\s+/).length;
      if (words < 7 || words > 50 || n >= 2 || /\b(can ?not|not supported|no longer|deprecated|unable)\b/i.test(quote)) continue;
      const open = (["cimd", "dcr"] as const).find((r) => !mcp && provesRoute(r, quote));
      const route = open || (!APP.test(quote) ? null : /\bmanifests?\b/i.test(quote) && !/android|chrome|browser extension/i.test(quote) ? "manifest" : /\bCLI\b|command[- ]line/.test(quote) && !WIDGET.test(quote) ? "api_cli" : null);
      if (route) { out.push({ source: s.id, quote, route }); n++; }
    }
  }
  const order = ["cimd", "dcr", "manifest", "api_cli"];
  return out.sort((a, b) => order.indexOf(a.route) - order.indexOf(b.route)).slice(0, 6);
}
