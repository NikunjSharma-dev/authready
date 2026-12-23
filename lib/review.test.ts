import assert from "node:assert/strict";
import { test } from "node:test";
import type { Loaded } from "./evidence";
import { docsUseConsole } from "./leads";
import { doubtNoWait, gateLines, keepOAuthReview, listingIsGate, otherProduct, shareLines, weaker } from "./review";
import type { Draft, Guide } from "./schema";

const page = (id: string, title: string, url: string, text = "", kind: Loaded["kind"] = "official"): Loaded => ({ id, title, url, text, kind, fetchedAt: "2026-12-23" });
const draft = (source: string, quote: string, title = "Submit for review") => {
  const c = { text: "Review takes 4 to 8 weeks.", evidence: [{ source, quote }] };
  return {
    headline: "Reviews take weeks.", difficulty: { testing: 2, launch: 4, reasons: ["Marketplace review", "Short tokens"] },
    wait: { kind: "review", minDays: 28, maxDays: 56, documented: null, notice: c, reports: [] }, approvalChecklist: [c], unknowns: [],
    steps: [{ title: "Create the app", phase: "create", detail: "", evidence: [] }, { title, phase: "approve", detail: "", evidence: [{ source, quote }] }],
  } as unknown as Draft;
};

test("an extension review is not OAuth approval, as on Airtable", () => {
  const d = draft("S1", "review wait times range from 4 to 8 weeks");
  const log = keepOAuthReview(d, [page("S1", "How long are Marketplace extension reviews taking? | Airtable Community", "https://community.airtable.com/x", "", "community")], "Airtable");
  assert.equal(d.wait.kind, "unknown");
  assert.deepEqual([d.wait.minDays, d.wait.maxDays, d.wait.notice, d.approvalChecklist.length, d.steps.length], [null, null, null, 0, 1]);
  assert.equal(d.difficulty.launch, 3);
  assert.deepEqual(d.difficulty.reasons, ["Short tokens"]);
  assert.match(d.unknowns[0].question, /Airtable review an OAuth app/);
  assert.ok(log.length >= 3);
});
test("an optional listing is dropped, as on FreshBooks", () => {
  const d = draft("S1", "Create a page for the integration", "Submit App Listing for Review");
  keepOAuthReview(d, [page("S1", "How to create your FreshBooks app listing", "https://www.freshbooks.com/api/how-to-create-your-freshbooks-listing", "Add a logo.")], "FreshBooks");
  assert.equal(d.wait.kind, "unknown");
});
test("a listing that lifts a limit still counts", () => {
  for (const text of ["Effective May 29, non-Marketplace apps are limited to 1 request per minute.", "Uncertified apps are limited to 25 connections.", "Your app cannot be installed by other companies until it is approved."]) {
    const pages = [page("S1", "App listing requirements", "https://x.dev/listing", text)], d = draft("S1", "Listing review takes 4 to 8 weeks");
    assert.ok(listingIsGate(pages), text);
    assert.equal(keepOAuthReview(d, pages, "X").length, 0);
    assert.equal(d.wait.maxDays, 56);
  }
});
test("an ordinary app review is left alone", () => {
  const d = draft("S1", "reviews take 4 to 8 weeks");
  assert.equal(keepOAuthReview(d, [page("S1", "App approval process", "https://x.dev/docs/marketplace-app-approval-process")], "X").length, 0);
  assert.equal(d.wait.kind, "review");
});
test("pages about extensions are skipped unless they cover OAuth", () => {
  assert.ok(otherProduct(page("S1", "Getting started", "https://airtable.com/developers/interface-extensions/guides/getting-started.md")));
  assert.ok(!otherProduct(page("S1", "OAuth for extensions", "https://x.dev/a")));
  assert.ok(!otherProduct(page("S1", "OAuth integrations", "https://airtable.com/developers/web/guides/oauth-integrations.md")));
});
test("docs that hand out a client secret beat live metadata", () => {
  assert.ok(docsUseConsole([page("S1", "Applications", "https://www.typeform.com/developers", "When you register your app, you'll receive the client_id and client_secret for your application.")]));
  assert.ok(!docsUseConsole([page("S1", "MCP", "https://x.dev/mcp", "Register your app to get a client secret.")]));
  assert.ok(!docsUseConsole([page("S1", "OAuth client", "https://docs.bsky.app/oauth", "Publish a client metadata JSON file. The URL is the client_id.")]));
});
test("no wait needs a quote about other customers", () => {
  const d = (quote: string, route = "console_only") => ({ headline: "Instant, with no review.", difficulty: { launch: 1, reasons: ["No mandatory app review", "Short tokens"] }, wait: { kind: "none" }, automation: { route }, beforeApproval: { text: "Connect users immediately without approval.", evidence: quote ? [{ source: "S1", quote }] : [] }, unknowns: [] }) as unknown as Draft;
  for (const weak of ["", "You can connect your own account right away."]) {
    const g = d(weak);
    assert.equal(doubtNoWait(g, "X").length, 1);
    assert.equal(g.wait.kind, "unknown");
    assert.match(g.headline, /could not confirm/);
    assert.deepEqual(g.difficulty.reasons, ["Short tokens"]);
  }
  for (const good of ["if you have not provided them, other users will not be able to authorize your integration", "Apps do not require approval before launch."]) assert.equal(doubtNoWait(d(good), "X").length, 0);
  assert.equal(doubtNoWait(d("", "cimd"), "X").length, 0);
});
test("limits on unreviewed apps are picked out for the writer", () => {
  const lines = gateLines([page("S1", "FAQ", "https://x.dev/faq", "Apps are fun to build and share here. Uncertified apps are limited to 25 connections in total."), page("S2", "Blog", "https://b.dev", "Uncertified apps are limited to 25 connections in total.", "community")]);
  assert.deepEqual(lines, [{ source: "S1", quote: "Uncertified apps are limited to 25 connections in total." }]);
});
test("a limit on uncertified apps means there is a review, as on Xero", () => {
  const d = { wait: { kind: "none" }, automation: { route: "console_only" }, difficulty: { launch: 2 }, beforeApproval: { text: "Each organisation is limited to connecting a maximum of five uncertified apps.", evidence: [] }, unknowns: [] } as unknown as Draft;
  assert.equal(doubtNoWait(d, "Xero").length, 1);
  assert.deepEqual([d.wait.kind, d.difficulty.launch], ["review", 3]);
});
test("a real submission step survives a mention of the listing, as on Zoom", () => {
  const d = draft("S1", "Submit your app for approval", "Submit for approval");
  d.steps[1].detail = "Complete the app listing and submit it.";
  assert.equal(keepOAuthReview(d, [page("S1", "Create an OAuth app", "https://developers.zoom.us/docs/integrations/create")], "Zoom").length, 0);
  assert.equal(d.steps.length, 2);
});
test("the sentence that lets other users connect is found, as on Airtable", () => {
  const text = "Most properties are optional, but note that the Privacy policy URL and Terms of service URL must be provided before sharing your\nOAuth integration with other users - if you have not provided them, other users will not be able to authorize your integration.\n\nAll of these fields are visible.";
  const share = shareLines([page("S1", "OAuth integrations", "https://airtable.com/developers/web/guides/oauth-integrations.md", text)]);
  assert.equal(share.length, 1);
  const g = { headline: "x", difficulty: { launch: 1, reasons: [] }, wait: { kind: "none" }, automation: { route: "console_only" }, beforeApproval: { text: "No review.", evidence: [] }, unknowns: [] } as unknown as Draft;
  assert.equal(doubtNoWait(g, "Airtable", share).length, 1);
  assert.equal(g.wait.kind, "none");
  assert.deepEqual(g.beforeApproval.evidence, share);
  assert.equal(shareLines([page("S1", "Apps", "https://x.dev/a", "Other users cannot install your app until it has been approved by our team.")]).length, 0);
});
test("a thin second run does not replace a better guide", () => {
  const g = (steps: number, backed: number) => ({ steps: Array(steps), labels: Object.fromEntries(Array.from({ length: backed }, (_, i) => [`steps.${i}`, "documented"])) }) as unknown as Guide;
  assert.deepEqual([weaker(g(4, 9), g(7, 20)), weaker(g(3, 20), g(7, 20)), weaker(g(6, 18), g(7, 20)), weaker(g(9, 30), g(4, 9))], [true, true, false, false]);
});
