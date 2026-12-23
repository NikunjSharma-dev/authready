import type { Guide } from "./schema";
import type { AuthServer, ProtectedResource } from "./tests";

export type Meta = NonNullable<Guide["discoveredMeta"]>;
const bare = (u: string) => u.split(/[?#]/)[0].replace(/\/$/, "");

/**
 * Live metadata is about the main API only if it is not an MCP server's, sits on the provider's own domain,
 * and names the same authorize URL as the docs. Several providers serve their MCP login from the main domain,
 * so the host name alone proves nothing.
 */
export function mainServer(servers: AuthServer[], authorizeUrl: string | undefined, isOfficial: (u: string) => boolean) {
  const own = servers.filter((s) => !s.isMcpHost && isOfficial(s.url));
  return authorizeUrl ? own.find((s) => bare(s.authorizationEndpoint) === bare(authorizeUrl)) : own[0];
}

export function buildMeta(servers: AuthServer[], resources: ProtectedResource[], docs: { authorizeUrl?: string; tokenUrl?: string }, isOfficial: (u: string) => boolean): Meta {
  const main = mainServer(servers, docs.authorizeUrl, isOfficial);
  const mcp = servers.filter((s) => s.isMcpHost);
  const resource = resources.find((r) => !r.isMcpHost && isOfficial(r.url));
  const all: Meta = {
    authorizeUrl: main ? bare(main.authorizationEndpoint) : docs.authorizeUrl,
    tokenUrl: main?.tokenEndpoint || docs.tokenUrl,
    pkceMethods: main?.pkceMethods.length ? main.pkceMethods : undefined,
    scopesSupported: main?.scopesSupported.length ? main.scopesSupported : undefined,
    protectedResourceUrl: resource?.url,
    cimdSupported: main?.cimdSupported || undefined,
    registrationEndpoint: main?.registrationEndpoint || undefined,
    mcpCimdSupported: mcp.some((s) => s.cimdSupported) || undefined,
    mcpRegistrationEndpoint: mcp.find((s) => s.registrationEndpoint)?.registrationEndpoint || undefined,
  };
  return Object.fromEntries(Object.entries(all).filter(([, v]) => v !== undefined)) as Meta;
}

/** An MCP server that logs in through the same place means the metadata may have been published for MCP clients. */
export const sharedWithMcp = (servers: AuthServer[], main?: AuthServer) => !!main && servers.some((s) => s.isMcpHost && bare(s.authorizationEndpoint) === bare(main.authorizationEndpoint));

/** Login hosts the first probe could not guess: the same brand on another ending, such as bsky.social for bsky.app, named on one official page or on three others. */
export function brandHosts(pages: { kind: string; text: string }[], brand: string) {
  const score = new Map<string, number>();
  for (const p of pages) {
    const hosts = new Set([...p.text.matchAll(/https:\/\/([a-z0-9.-]+\.[a-z]{2,})/gi)].map((m) => m[1].toLowerCase()));
    for (const h of hosts) if (h.split(".").at(-2) === brand) score.set(h, (score.get(h) || 0) + (p.kind === "official" ? 3 : 1));
  }
  return [...score].filter(([, n]) => n >= 3).sort((a, b) => b[1] - a[1]).map(([h]) => h);
}

/** Hosting a metadata URL beats registering, and registering beats a console. MCP-only support never counts. */
export const liveRoute = (m: Meta): "cimd" | "dcr" | null => (m.cimdSupported ? "cimd" : m.registrationEndpoint ? "dcr" : null);
