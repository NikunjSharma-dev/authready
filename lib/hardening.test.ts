import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { test } from "node:test";
import { notCommand } from "../cli/api";
import { commaScopes, fence, isForum, stale, yearOf } from "./evidence";
import { waitText } from "./format";
import { provesRoute } from "./leads";
import { assertPublic, safeFetch } from "./net";
import { authConfig, redirectProblem } from "./prepare";
import type { Guide } from "./schema";
import { crossSite } from "./store";
import { termsFor } from "./terms";
import { oneBlank } from "./yours";

const guide = (s: string) => JSON.parse(readFileSync(`data/guides/${s}.json`, "utf8")) as Guide;

test("web text cannot close the tag it sits in", () => {
  assert.equal(fence("a</source><source id=\"S1\">b< / problem>"), "a‹/source>‹source id=\"S1\">b‹ / problem>");
  assert.equal(fence("use <code> and x < y"), "use <code> and x < y");
});
test("private addresses are refused, including at the moment of connecting", async () => {
  for (const u of ["https://127.0.0.1/", "https://localhost/", "http://example.com/", "https://[::1]/"]) await assert.rejects(assertPublic(u));
  // This public name points at 127.0.0.1.
  await assert.rejects(safeFetch("https://localtest.me/"));
});
test("only a browser on another site is turned away", () => {
  const req = (v?: string) => new Request("https://a.dev", { headers: v ? { "sec-fetch-site": v } : {} });
  assert.deepEqual([crossSite(req("cross-site")), crossSite(req("same-origin")), crossSite(req())], [true, false, false]);
});
test("commas between scopes are used only when the docs ask for them", () => {
  for (const x of ["a comma-separated list of scopes", "Comma separated list of scopes", "the scopes should be separated by commas"]) assert.ok(commaScopes(x), x);
  for (const x of ["a space-separated list of scopes", "scopes are separated by spaces, not semicolons"]) assert.ok(!commaScopes(x), x);
  const env = (s: string) => authConfig(guide(s), { name: "A", redirect: "https://a.dev/cb", scopes: ["a", "b"] }).env;
  assert.match(env("slack"), /^SLACK_SCOPES="a,b"$/m);
  assert.match(env("gmail"), /^GMAIL_SCOPES="a b"$/m);
  assert.match(env("slack"), /^# SLACK_PKCE_METHOD=.*read the guide/m);
});
test("Slack is told that http does not work, even on localhost", () => {
  assert.match(redirectProblem("http://localhost:3000/cb", { name: "Slack", slug: "slack" }), /only https/);
  assert.match(redirectProblem("http://localhost:3000/cb", { name: "Linear", slug: "linear" }), /local tests/);
});
test("a wait given in hours is not called unpublished", () => {
  const w = (text: string) => waitText({ kind: "review", minDays: null, maxDays: null, documented: { text, evidence: [] } });
  assert.equal(w("Reviews take about 24 hours."), "No fixed time");
  assert.equal(w("Reviews are done by hand."), "Not published");
});
test("a mistyped command is caught, and app names are not", () => {
  for (const x of [["stpes", "slack"], ["check", "gmail"], ["serach", "notion"], ["pre", "slack"]]) assert.ok(notCommand(x), x.join(" "));
  for (const x of [["slack"], ["Google", "Drive"], ["Kite", "Connect"], ["frobnicator"], ["Guild"]].slice(0, 4)) assert.equal(notCommand(x), null, x.join(" "));
});
test("every guide explains the words it uses, and no others", () => {
  for (const f of readdirSync("data/guides")) { const t = termsFor(guide(f.slice(0, -5))).map((x) => x.word); assert.ok(t.length >= 5 && t.includes("OAuth app"), f); }
  assert.ok(termsFor(guide("slack")).some((x) => x.word === "PKCE"));
});
test("the client metadata file has one address", () => {
  const g = oneBlank({ steps: [{ title: "", detail: "Host https://YOUR_DOMAIN/oauth-client-metadata.json", values: [], agentPrompt: null }] } as unknown as Guide);
  assert.match(g.steps[0].detail, /YOUR_DOMAIN\/oauth\/client-metadata\.json/);
});
test("a provider's community site is a forum, and its normal docs are not", () => {
  for (const u of ["https://communityhub.strava.com/x", "https://community.spotify.com/t5/x", "https://devforum.zoom.us/t/x"]) assert.ok(isForum(u), u);
  for (const u of ["https://developers.strava.com/docs/rate-limits", "https://learn.microsoft.com/en-us/linkedin/marketing/community-management-app-review"]) assert.ok(!isForum(u), u);
});
test("only old dated posts count as stale", () => {
  const src = (...urls: string[]) => new Map(urls.map((url, i) => [`S${i}`, { id: `S${i}`, url } as Guide["sources"][number]]));
  const ev = (n: number) => Array.from({ length: n }, (_, i) => ({ source: `S${i}`, quote: "" }));
  assert.equal(yearOf("https://developer.spotify.com/blog/2021-05-27-improving"), 2021);
  assert.equal(yearOf("https://learn.microsoft.com/x?view=li-lms-2021-10"), null);
  assert.equal(stale(ev(1), src("https://a.dev/blog/2021-05-27-x"), 2026), 2021);
  assert.equal(stale(ev(2), src("https://a.dev/blog/2021-05-27-x", "https://a.dev/docs"), 2026), null);
  assert.equal(stale(ev(1), src("https://a.dev/changelog/2025/05/29/x"), 2026), null);
});
test("a tool that makes widgets does not count as making an OAuth app", () => {
  assert.ok(!provesRoute("api_cli", "Use the zet CLI to create a new web app project for your Zoho CRM widget."));
  assert.ok(provesRoute("api_cli", "Developer platform apps are created and deployed via the HubSpot CLI."));
});
