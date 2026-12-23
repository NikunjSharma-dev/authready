import assert from "node:assert/strict";
import { test } from "node:test";
import { COMPOSIO_CALLBACK, connectPy, connectTs, forwardRoute, handoffNotes, needsOwnCallback, switchTs, toolkit } from "./composio";
import type { Guide } from "./schema";

const app = (name: string, status: Guide["composio"]["status"], id?: string) => ({ app: { name, domain: "x.dev", about: "" }, composio: { status, toolkit: id } }) as Pick<Guide, "app" | "composio">;

test("an app outside the catalogue gets no Composio code", () => assert.equal(toolkit(app("X", "absent")), null));
test("names and IDs become valid code", () => {
  const k = toolkit(app("8x8 Connect", "own", "21ST_MCP"))!;
  assert.equal(k.env, "_8X8_CONNECT");
  assert.ok(connectTs(k, 'A "b"', COMPOSIO_CALLBACK).includes("authConfigs: { '21st_mcp': authConfig.id }"));
  assert.ok(connectTs(k, 'A "b"', COMPOSIO_CALLBACK).includes('name: "A \\"b\\""'));
  assert.ok(connectPy(k, "A", COMPOSIO_CALLBACK).includes('os.environ["_8X8_CONNECT_CLIENT_ID"]'));
  assert.ok(switchTs(k).includes("return MANAGED"));
});
test("Slack links to the own-app walkthrough, not the managed one", () => assert.equal(toolkit(app("Slack", "managed", "SLACK"))!.guide, "https://composio.dev/auth/slack_custom"));
test("only Google toolkits ask for a callback on your own domain", () => {
  assert.ok(needsOwnCallback(app("Gmail", "managed", "GMAIL")));
  assert.ok(!needsOwnCallback(app("Maps", "own", "MAPEXPORTER_GOOGLE_MAPS_MCP")));
  assert.ok(!handoffNotes(app("Xero", "own", "XERO")).some((n) => /reconnect|Google/.test(n)));
});
test("the forwarding route keeps the provider's query exactly", () => {
  const code = forwardRoute.replace("export function GET(request: Request)", "return function (request)");
  const res: Response = new Function(code)()(new Request("https://a.dev/cb?code=4%2F0A%2Bx&state=a%20b"));
  assert.equal(res.status, 302);
  assert.equal(res.headers.get("location"), `${COMPOSIO_CALLBACK}?code=4%2F0A%2Bx&state=a%20b`);
});
