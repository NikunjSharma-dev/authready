import assert from "node:assert/strict";
import { test } from "node:test";
import { countRun } from "./store";

test("one visitor cannot use every live run, and the old number format still counts", () => {
  let raw = "3";
  for (let i = 0; i < 2; i++) { const r = countRun(raw, "a", 50, 2); assert.equal(r.slot, "ok"); raw = r.next; }
  assert.equal(countRun(raw, "a", 50, 2).slot, "person");
  assert.equal(countRun(raw, "b", 50, 2).slot, "ok");
  assert.equal(countRun(raw, "b", 5, 2).slot, "day");
  assert.equal(countRun("", "", 50, 2).next, '{"n":1,"by":{}}');
});
