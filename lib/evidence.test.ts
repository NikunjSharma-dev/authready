import assert from "node:assert/strict";
import { test } from "node:test";
import { around, condense, labelFor, quoteFound, repairQuote, isForum } from "./evidence";
import { mins, waitText } from "./format";
import { assertPublic } from "./net";
import { provesRoute, shortcuts } from "./leads";
import { needsPerson } from "./owners";
import { agentBrief, PREFILL, registerCommand } from "./prepare";
import type { Guide } from "./schema";
import { redact } from "./redact";
import { replyText } from "./unstick";
import { calendarDays, daysIn, longestReport, quotesProvider, reportDate } from "./wait";

test("a copied quote is found through markdown and typography", () => {
  const page = "Apps in **Testing** mode expire [refresh tokens](https://x.y) after 7 days – “always”.";
  assert.ok(quoteFound('Testing mode expire refresh tokens after 7 days - "always"', page));
});
test("an invented or trivial quote is rejected", () => {
  assert.ok(!quoteFound("refresh tokens never expire for anyone", "refresh tokens expire after 7 days"));
  assert.ok(!quoteFound("tokens", "refresh tokens expire after 7 days"));
  assert.ok(!quoteFound("", "anything"));
});
test("labels follow the strongest surviving source", () => {
  const s = (id: string, kind: "official" | "community" | "test") => [id, { id, kind, title: "", url: "", fetchedAt: "" }] as const;
  const m = new Map([s("S1", "official"), s("S2", "community"), s("T1", "test")]);
  assert.equal(labelFor([{ source: "S2", quote: "" }], m), "reported");
  assert.equal(labelFor([{ source: "S2", quote: "" }, { source: "S1", quote: "" }], m), "documented");
  assert.equal(labelFor([], m), "unverified");
});
test("long pages are cut to budget and keep the OAuth passages", () => {
  const filler = Array.from({ length: 300 }, (_, i) => `Filler paragraph ${i} about company culture and lunch.`).join("\n\n");
  const out = condense(filler + "\n\nRedirect URI must use https and refresh token scope review applies.\n\n" + filler, 3000);
  assert.ok(out.length < 4500 && out.includes("Redirect URI must use https"));
});
test("pasted secrets and emails are hidden, error codes are kept", () => {
  const out = redact('jo@acme.com got redirect_uri_mismatch client_secret=abcd1234efgh {"access_token":"xoxb-99"} Authorization: Bearer abc.def-12345 code=4/0AbCdEf id 1234567890-abcdefghijklmnopqrstuv0123456789.apps.googleusercontent.com');
  for (const leak of ["jo@acme", "abcd1234", "abc.def", "0AbCdEf", "xoxb-99", "abcdefghijklmnop"]) assert.ok(!out.includes(leak), leak + " in " + out);
  assert.ok(out.includes("redirect_uri_mismatch"));
  assert.ok(redact("Error AADSTS700016 and invalid_team_for_non_distributed_app").includes("invalid_team_for_non_distributed_app"));
});
test("a drafted reply never states a change as fact", () => {
  const out = replyText({ opening: "Hello.", changes: ["We added the disclosure at [URL]", "Confirm: We recorded a new video"], closing: "Please look again." });
  assert.equal(out, "Hello.\n\n- [Confirm: We added the disclosure at URL]\n- [Confirm: We recorded a new video]\n\nPlease look again.");
});
test("times read naturally", () => {
  const w = (minDays: number | null, maxDays: number | null, kind: "none" | "review" = "review") => waitText({ kind, minDays, maxDays, documented: null, notice: null, reports: [] });
  assert.equal(w(28, null), "4+ weeks");
  assert.equal(w(null, null), "Not published");
  assert.equal(w(null, null, "none"), "None");
  assert.equal(w(3, 5), "3–5 days");
  assert.equal(w(null, 84), "Up to 12 weeks");
  assert.equal(w(14, 42), "2–6 weeks");
  assert.equal(mins(20, 45), "20–45 min");
});
test("private and non-https hosts are refused", async () => {
  for (const u of ["http://example.com", "https://127.0.0.1", "https://localhost", "https://[::1]/", "https://169.254.169.254/latest", "https://user@example.com", "https://localtest.me"])
    await assert.rejects(assertPublic(u));
});
test("the checker sees the passage around a quote that markdown broke up", () => {
  const page = "Intro. ".repeat(300) + "The [initial\nresponse](https://x.y/z) arrives within **72 hours**. AFTER" + " End.".repeat(300);
  assert.ok(around("The initial response arrives within 72 hours", page).includes("AFTER"));
  assert.equal(around("words that are nowhere here", page), "words that are nowhere here");
});
test("lengths of time are read from plain sentences", () => {
  assert.deepEqual(daysIn("over 10+ weeks, 10 business days, 10-14 days, two months, a month"), [70, 14, 10, 14, 60, 30]);
  assert.deepEqual(daysIn("version 10 of the app"), []);
});
test("a reported wait counts only when its quote has the same number", () => {
  const r = (text: string, quote: string) => ({ text, when: null, evidence: [{ source: "S1", quote }] });
  assert.equal(longestReport({ reports: [r("Waited 7 weeks.", "for the last 7 Weeks"), r("Waited over 10 weeks.", "been over 10 weeks with no first response")] }), 70);
  assert.equal(longestReport({ reports: [r("Waited forty-seven days.", "forty-seven days from submission to approval")] }), 47);
  assert.deepEqual(daysIn("sixty days, then fifteen days, then twenty one days"), [60, 15, 21]);
  assert.equal(longestReport({ reports: [r("Waited 20 weeks.", "it took a very long time")] }), null);
});
test("console work needs a person and code does not", () => {
  const s = (title: string, detail: string, phase: "create" | "configure" | "approve" | "test") => needsPerson({ title, detail, phase });
  assert.ok(s("Select API Scopes", "On the Scopes page, select Add Scopes.", "configure"));
  assert.ok(s("Submit", "Send it.", "approve"));
  assert.ok(!s("Build the install flow", "Send users to the consent page, then exchange the code.", "configure"));
  assert.ok(!s("Choose the narrowest scopes", "Map each feature to one scope.", "create"));
});
test("prefilled links carry the developer's values and shell text is quoted", () => {
  const i = { name: "Jo's agent", redirect: "https://a.dev/cb?x=1&y=2", scopes: ["chat:write"] };
  const m = JSON.parse(new URL(PREFILL.slack.build(i).url).searchParams.get("manifest_json")!);
  assert.deepEqual(m.oauth_config, { redirect_urls: [i.redirect], scopes: { bot: ["chat:write"] } });
  assert.equal(new URL(PREFILL.linear.build(i).url).searchParams.get("oauth.redirect_uris"), i.redirect);
  assert.ok(registerCommand("https://x.dev/register", i).includes("Jo'\\''s agent"));
});
test("the coding agent task leaves tokens to Composio when its callback is used", () => {
  const g = { app: { name: "X", domain: "x.dev", about: "" }, slug: "x", gotchas: [], labels: {}, automation: {} } as unknown as Guide;
  assert.ok(agentBrief(g, { name: "a", redirect: "https://backend.composio.dev/api/v3/toolkits/auth/callback", scopes: [] }).includes("do not write a callback route"));
  assert.ok(agentBrief(g, { name: "a", redirect: "https://a.dev/cb", scopes: [] }).includes("Write the callback route"));
});
test("a nearly right quote is replaced by the page's own sentence, unless a number changed", () => {
  const page = "Other text here. On the **Scopes** page, select [Add Scopes](https://x.y) and choose at least 2 scopes for the app. More text.";
  assert.equal(repairQuote("On the Scopes page select Add Scopes and choose at least 2 scopes for your app", page), "On the Scopes page, select Add Scopes and choose at least 2 scopes for the app.");
  assert.equal(repairQuote("On the Scopes page select Add Scopes and choose at least 5 scopes for your app", page), null);
  assert.equal(repairQuote("Review of every public app takes exactly the same time everywhere", page), null);
});
test("a provider's promise repeated by a developer is told apart from a wait", () => {
  assert.ok(quotesProvider("Zoom notes a 72-hour first-response SLA.", "Zoom"));
  assert.ok(quotesProvider("The website says it can take up to 21 business days", "Pipedrive"));
  assert.ok(!quotesProvider("It has now been over 10 weeks with no first response.", "Zoom"));
});
test("official sentences about manifests and CLIs are found by code", () => {
  const src = (kind: "official" | "community", text: string) => ({ id: "S1", kind, title: "", url: "", fetchedAt: "", text });
  const zoom = "You define your app's configuration in the manifest JSON, then upload the JSON file using either the app build flow or an API to create a new general app.";
  assert.equal(shortcuts([src("official", `Intro.\n${zoom}\nMore.`)])[0].route, "manifest");
  assert.equal(shortcuts([src("community", zoom)]).length, 0);
  assert.equal(shortcuts([src("official", "Click Create app in the dashboard and enter a name for your new app.")]).length, 0);
});
test("a route needs a quote about creating the app itself", () => {
  assert.ok(!provesRoute("manifest", "create the manifest for your app, and add it to your app's listing in Developer Hub"));
  assert.ok(!provesRoute("api_cli", "Every app that talks to Pipedrive starts with the same setup before you write any business logic."));
  assert.ok(provesRoute("api_cli", "Developer platform apps are created and deployed via the HubSpot CLI."));
  assert.ok(provesRoute("manifest", "You can register a GitHub App from a manifest."));
});
test("a report's date must come from its page", () => {
  assert.equal(reportDate("Nov 2023", "Page published 2026-10\n\nOur app has been in review."), "thread from October 2026");
  assert.equal(reportDate("May 2026", "Submitted on February 17, 2026."), "May 2026");
  assert.equal(reportDate("Nov 2023", "No dates here."), null);
});
test("private keys, cookies, tokens and logins in URLs are hidden", () => {
  const f = "A1b2C3d4E5f6";
  for (const x of ["eyJhbGciOiJIUzI1NiJ9." + f + "." + f, "AKIAIOSFODNN7EXAMPLE", "aws_secret_access_key=" + f, "postgres" + "://bob:" + "not-a-real-one" + "@db.example.com/x", "X-Api-Key: " + f, "Cookie: session=" + f, "-----BEGIN PRIVATE KEY-----\nMIIEvQ\n" + f + "\n-----END PRIVATE KEY-----", '"secret": "' + f + '"', "token=" + f, "signing_secret=" + f, "passwd: hunter2pw"]) {
    const out = redact(x);
    for (const leak of [f, "hunter2", "AKIA", "MIIE"]) assert.ok(!out.includes(leak), out);
  }
  assert.equal(redact("Error 400: invalid_grant, token expired, version 1.2.3"), "Error 400: invalid_grant, token expired, version 1.2.3");
});
test("forum pages on a provider's own site are not official docs", () => {
  for (const u of ["https://kite.trade/forum/discussion/20/x", "https://developers.facebook.com/community/threads/1", "https://discuss.google.dev/t/1"]) assert.ok(isForum(u), u);
  for (const u of ["https://learn.microsoft.com/en-us/linkedin/marketing/community-management-app-review", "https://docs.slack.dev/quickstart"]) assert.ok(!isForum(u), u);
});
test("a long page never loses its review time or user limit", () => {
  const noise = Array.from({ length: 60 }, (_, i) => `Register the OAuth client, set scope ${i}, redirect URI, token refresh and publish the app for review.`).join("\n\n");
  for (const line of ["We'll email you to confirm we received your submission, and we aim to send a decision within 10 business days.", "Up to 5 other users can be added on the User Management page."])
    assert.ok(condense(`${noise}\n\n${line}\n\n${noise}`, 3000).includes(line));
});
test("business days become calendar days", () => {
  const wait = (text: string, minDays: number | null, maxDays: number) => { const w = { documented: { text, evidence: [] }, minDays, maxDays }; calendarDays(w); return [w.minDays, w.maxDays]; };
  assert.deepEqual(wait("Webflow aims to decide within 10 business days.", 10, 10), [null, 14]);
  assert.deepEqual(wait("Up to 10 business days on one page, 6 weeks for restricted scopes.", 10, 42), [10, 42]);
});
