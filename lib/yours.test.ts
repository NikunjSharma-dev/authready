import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { test } from "node:test";
import type { Guide } from "./schema";
import { callback, fill, NOBODY, oneBlank, personalise, readDomain } from "./yours";

const guides = readdirSync("data/guides").map((f) => JSON.parse(readFileSync(`data/guides/${f}`, "utf8")) as Guide);
const me = { name: "Acme & Co", domain: "https://App.Acme.com/x" };

test("a domain is read from whatever people paste, and nonsense is refused", () => {
  assert.deepEqual(["acme.com", " https://App.Acme.com/x?y=1 ", "acme.co.in", "acme", "me@acme.com", "javascript:alert(1)", "acme.com evil", "localhost", "10.0.0.1", ""].map(readDomain), ["acme.com", "app.acme.com", "acme.co.in", "", "", "", "", "", "", ""]);
});
test("your details fill every step and leave the evidence alone", () => {
  for (const g of guides) {
    const mine = personalise(g, me);
    assert.ok(!JSON.stringify(mine.steps.map((s) => [s.detail, s.agentPrompt, s.values])).includes("YOUR_DOMAIN"), g.slug);
    assert.deepEqual(mine.steps.map((s) => [s.title, s.evidence]), g.steps.map((s) => [s.title, s.evidence]));
    assert.equal(personalise(g, NOBODY), g);
  }
  assert.equal(fill("https://x.dev/new?name=YOUR_APP_NAME", me), "https://x.dev/new?name=Acme%20%26%20Co");
  assert.equal(fill("Call it YOUR_APP_NAME", { name: "$& Co", domain: "" }), "Call it $& Co");
});
test("the config uses the same callback the steps tell you to register", () => {
  const slack = guides.find((g) => g.slug === "slack")!;
  assert.equal(callback(slack, NOBODY), "https://YOUR_DOMAIN/slack/oauth_redirect");
  assert.equal(callback(personalise(slack, me), me), "https://app.acme.com/slack/oauth_redirect");
  assert.equal(callback({ steps: [] }, me), "https://app.acme.com/oauth/callback");
});
test("every name the agent gives a blank ends up filled, in the step and in the config", () => {
  const values = [["Redirect URI", "YOUR_CALLBACK_URL"], ["Redirect URI", "https://YOUR_CALLBACK_URL"], ["Redirect URI", "YOUR_PRODUCTION_CALLBACK_URL"], ["redirect_uri", "YOUR_REDIRECT_URI"], ["Privacy", "YOUR_PRIVACY_URL"], ["Terms", "YOUR_TOS_URL"], ["Link", "https://x.dev/auth?client_id=YOUR_CLIENT_ID&redirect_uri=YOUR_REDIRECT_URI"], ["Site", "YOUR_WEBSITE_URL"]].map(([label, value]) => ({ label, value }));
  const g = oneBlank({ steps: [{ detail: "Enter YOUR_CALLBACK_URL.", agentPrompt: "", values }] } as unknown as Guide), mine = personalise(g, me), back = "https://app.acme.com/oauth/callback";
  assert.deepEqual(mine.steps[0].values.map((v) => v.value), [back, back, back, back, "https://app.acme.com/privacy", "https://app.acme.com/terms", `https://x.dev/auth?client_id=YOUR_CLIENT_ID&redirect_uri=${encodeURIComponent(back)}`, "https://app.acme.com/"]);
  assert.equal(mine.steps[0].detail, `Enter ${back}.`);
  assert.equal(callback(mine, me), back);
  for (const x of guides) assert.ok(!/YOUR_[A-Z_]*(CALLBACK|REDIRECT|PRIVACY)/.test(JSON.stringify(oneBlank(x).steps.map((s) => s.values))), x.slug);
});
test("a domain under another name is the same blank, and its path becomes the callback", () => {
  const g = oneBlank({ steps: [{ detail: "", agentPrompt: "", values: [{ label: "Redirect URI", value: "https://YOUR_APP_DOMAIN/callback" }, { label: "Again", value: "YOUR_CALLBACK_URL" }] }] } as unknown as Guide);
  assert.deepEqual(personalise(g, me).steps[0].values.map((v) => v.value), ["https://app.acme.com/callback", "https://app.acme.com/callback"]);
});
