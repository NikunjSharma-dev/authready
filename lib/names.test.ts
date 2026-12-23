import assert from "node:assert/strict";
import { test } from "node:test";
import catalogue from "../data/composio.json";
import { closeNames, edits, exact, type Row } from "./names";

const rows = catalogue as unknown as Row[];
const first = (q: string) => closeNames(q, rows)[0]?.[0];

test("a typo finds the app that was meant", () => {
  assert.equal(edits("slakc", "slack"), 1);
  for (const [typed, meant] of [["slakc", "Slack"], ["Slcak", "Slack"], ["gmial", "Gmail"], ["linkdin", "LinkedIn"], ["notoin", "Notion"], ["hubspto", "HubSpot"]]) assert.equal(first(typed)?.toLowerCase(), meant.toLowerCase(), typed);
});
test("extra words do not hide the app", () => {
  for (const q of ["slack login", "Slack OAuth app", "how to connect slack", "slack api"]) assert.equal(first(q), "Slack", q);
});
test("known names, websites and unfamiliar apps are never questioned", () => {
  for (const q of ["Slack", "slack", "GMAIL", "slack.com", "https://mercury.com/api", "Ramp", "Kite Connect", "Kite", "Loom", "Tebex", "Plaid", "Frobnicator", "xqzzy", "ab", "", "日本"]) assert.deepEqual(closeNames(q, rows), [], q);
});
test("an exact name finds its own row and not the MCP copy", () => {
  assert.equal(exact("  SLACK ", rows)?.[1], "SLACK");
  assert.equal(exact("", rows), undefined);
});
test("no app in the catalogue is mistaken for another when typed correctly", () => {
  for (const r of rows) assert.deepEqual(closeNames(r[0], rows), [], r[0]);
});
