import assert from "node:assert/strict";
import { test } from "node:test";
import { condense, labelFor, quoteFound } from "./evidence";
import { mins, waitText } from "./format";
import { assertPublic } from "./net";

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
test("times read naturally", () => {
  const w = (minDays: number | null, maxDays: number | null, kind: "none" | "review" = "review") => waitText({ kind, minDays, maxDays, documented: null, reported: null });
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
