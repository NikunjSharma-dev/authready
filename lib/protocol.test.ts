import assert from "node:assert/strict";
import { test } from "node:test";
import { provesRoute, shortcuts } from "./leads";
import { needsPerson } from "./owners";
import { authConfig, clientMetadata, clientMetadataUrl } from "./prepare";
import { brandHosts, buildMeta, liveRoute, sharedWithMcp } from "./protocol";
import type { Guide } from "./schema";
import { describeDiscovery, discover, metadataUrls } from "./tests";

const web = (pages: Record<string, unknown>) => {
  const asked: string[] = [];
  const get = async (url: string) => {
    asked.push(url);
    if (url.includes("down.")) throw new Error("timeout");
    return { status: pages[url] ? 200 : 404, body: pages[url] ? JSON.stringify(pages[url]) : "<html>Not found</html>" };
  };
  return { get, asked };
};
const server = (h: string, extra = {}) => ({ issuer: `https://${h}`, authorization_endpoint: `https://${h}/authorize`, token_endpoint: `https://${h}/token`, code_challenge_methods_supported: ["S256"], ...extra });
const official = (u: string) => /(^|\.)example\.com$/.test(new URL(u).hostname);
const PRM = "/.well-known/oauth-protected-resource", AS = "/.well-known/oauth-authorization-server";

test("protected resource metadata leads to a server that supports CIMD, and 404s are harmless", async () => {
  const { get } = web({
    [`https://api.example.com${PRM}`]: { resource: "https://api.example.com", authorization_servers: ["https://auth.example.com"], scopes_supported: ["read"] },
    [`https://auth.example.com${AS}`]: server("auth.example.com", { client_id_metadata_document_supported: true }),
  });
  const { servers, resources } = await discover(["api.example.com", "down.example.com", "www.example.com"], get);
  assert.equal(resources[0].authorizationServers[0], "https://auth.example.com");
  assert.equal(servers.length, 1);
  assert.equal(servers[0].cimdSupported, true);
  assert.match(describeDiscovery(servers[0]).result, /advertises Client ID Metadata Documents \(CIMD\)/);
  const meta = buildMeta(servers, resources, {}, official);
  assert.equal(meta.cimdSupported, true);
  assert.equal(meta.protectedResourceUrl, `https://api.example.com${PRM}`);
  assert.equal(liveRoute(meta), "cimd");
});
test("MCP-only CIMD and registration never become the main API's route", async () => {
  const { get } = web({ [`https://mcp.example.com${AS}`]: server("mcp.example.com", { client_id_metadata_document_supported: true, registration_endpoint: "https://mcp.example.com/register" }) });
  const { servers, resources } = await discover(["example.com", "mcp.example.com"], get);
  const meta = buildMeta(servers, resources, { authorizeUrl: "https://example.com/oauth/authorize" }, official);
  assert.equal(meta.mcpCimdSupported, true);
  assert.equal(meta.mcpRegistrationEndpoint, "https://mcp.example.com/register");
  assert.equal(meta.cimdSupported, undefined);
  assert.equal(meta.registrationEndpoint, undefined);
  assert.equal(liveRoute(meta), null);
});
test("a login server reached only through an MCP server still counts as MCP", async () => {
  const { get } = web({
    [`https://mcp.example.com${PRM}/mcp`]: { resource: "https://mcp.example.com/mcp", authorization_servers: ["https://auth.example.com"] },
    [`https://auth.example.com${AS}`]: server("auth.example.com", { client_id_metadata_document_supported: true }),
  });
  const { servers, resources } = await discover(["example.com", "mcp.example.com"], get);
  assert.equal(liveRoute(buildMeta(servers, resources, {}, official)), null);
});
test("metadata on the main domain counts only if it names the documented authorize URL", async () => {
  const { get } = web({ [`https://example.com${AS}`]: server("example.com", { registration_endpoint: "https://example.com/register" }) });
  const { servers, resources } = await discover(["example.com"], get);
  assert.equal(liveRoute(buildMeta(servers, resources, { authorizeUrl: "https://example.com/oauth/v2/authorize" }, official)), null);
  assert.equal(liveRoute(buildMeta(servers, resources, { authorizeUrl: "https://example.com/authorize" }, official)), "dcr");
});
test("metadata that describes another resource or issuer is ignored", async () => {
  const { get, asked } = web({
    [`https://example.com${PRM}`]: { resource: "https://other.dev", authorization_servers: ["https://auth.other.dev"] },
    [`https://api.example.com${PRM}`]: { resource: "https://api.example.com", authorization_servers: ["https://auth.example.com"] },
    [`https://auth.example.com${AS}`]: { ...server("auth.example.com"), issuer: "https://evil.dev" },
  });
  const { servers, resources } = await discover(["example.com", "api.example.com"], get);
  assert.equal(resources.length, 1);
  assert.equal(servers.length, 0);
  assert.ok(!asked.some((u) => u.includes("other.dev")));
});
test("the well-known part goes before an issuer's path", () => {
  assert.deepEqual(metadataUrls("https://a.dev/tenant/"), [`https://a.dev${AS}/tenant`, "https://a.dev/tenant/.well-known/openid-configuration"]);
});
test("CIMD and DCR need explicit words, and MCP docs do not count", () => {
  assert.ok(provesRoute("cimd", "The server supports Client ID Metadata Documents for public clients."));
  assert.ok(provesRoute("dcr", "Apps can use dynamic client registration to obtain a client ID."));
  assert.ok(!provesRoute("dcr", "Our MCP server supports dynamic client registration for AI clients."));
  assert.ok(!provesRoute("dcr", "We do not support dynamic client registration at this time."));
  assert.ok(needsPerson({ title: "Create the app", detail: "Open the developer console and click New app.", phase: "create" }));
});
test("server config never states an unverified value", () => {
  const g = (discoveredMeta: Guide["discoveredMeta"], route = "console_only") => ({ app: { name: "X" }, slug: "x", composio: { status: "absent" }, gotchas: [], labels: {}, automation: { route }, discoveredMeta }) as unknown as Guide;
  const i = { name: "Bot", redirect: "https://a.dev/cb", scopes: ["read", "write"] };
  const empty = authConfig(g(undefined), i);
  assert.match(empty.env, /^# X_AUTHORIZE_URL=/m);
  assert.match(empty.env, /^# X_PKCE_METHOD=/m);
  assert.equal(JSON.parse(empty.json).authorize_url, undefined);
  const full = authConfig(g({ authorizeUrl: "https://x.dev/a", tokenUrl: "https://x.dev/t", pkceMethods: ["plain", "S256"] }), i);
  assert.match(full.env, /^X_PKCE_METHOD=S256$/m);
  assert.match(full.env, /^X_SCOPES="read write"$/m);
  assert.match(full.env, /^X_CLIENT_SECRET=$/m);
  assert.doesNotMatch(authConfig(g({ cimdSupported: true }, "cimd"), i).env, /CLIENT_SECRET/);
});
test("client metadata carries its own URL and no secret", () => {
  const i = { name: "Bot", redirect: "https://a.dev/cb", scopes: ["read"] };
  const m = JSON.parse(clientMetadata(i));
  assert.equal(m.client_id, "https://a.dev/oauth/client-metadata.json");
  assert.equal(m.token_endpoint_auth_method, "none");
  assert.ok(!("client_secret" in m));
  assert.equal(clientMetadataUrl("http://localhost:3000/cb"), "https://YOUR_DOMAIN/oauth/client-metadata.json");
  assert.equal(clientMetadataUrl("https://backend.composio.dev/api/v3/toolkits/auth/callback"), "https://YOUR_DOMAIN/oauth/client-metadata.json");
});
test("a login host on another ending is found in the provider's own pages", () => {
  assert.deepEqual(brandHosts([{ kind: "official", text: "Use https://bsky.social/xrpc. See https://example.com and https://notbsky.app" }, { kind: "community", text: "https://bsky.evil.xyz https://bsky.fake" }], "bsky"), ["bsky.social"]);
});
test("a login server shared with an MCP server is flagged", async () => {
  const { get } = web({ [`https://example.com${AS}`]: server("example.com"), [`https://mcp.example.com${AS}`]: server("example.com") });
  const { servers } = await discover(["example.com", "mcp.example.com"], get);
  assert.ok(sharedWithMcp(servers, servers.find((s) => !s.isMcpHost)));
});
test("an official sentence about hosted client metadata is found, unless it is about MCP", () => {
  const src = (title: string) => ({ id: "S1", kind: "official" as const, title, url: "https://x.dev/oauth", fetchedAt: "", text: "Intro.\nThe `client_id` is a fully-qualified web URL pointing to the public client metadata (JSON document).\n" });
  assert.equal(shortcuts([src("OAuth spec")])[0].route, "cimd");
  assert.equal(shortcuts([src("MCP server")]).length, 0);
});
