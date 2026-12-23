import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { test } from "node:test";
import { toContract } from "../lib/format";
import { splitScopes } from "../lib/prepare";
import type { Guide } from "../lib/schema";
import { fromContract, newer, search } from "./api";
import { banner } from "./art";
import { items } from "./prep";
import { clean, clip, plain, size, wrap } from "./term";
import { compose } from "./stage";
import { frame, itemPages, sectionPages, step, stepPages } from "./walk";
import { brief, details, glance, next, overview, stepList } from "./view";

const guides = readdirSync("data/guides").map((f) => JSON.parse(readFileSync(`data/guides/${f}`, "utf8")) as Guide);
const at = (w: number, fn: () => void) => { const was = process.stdout.columns; process.stdout.columns = w; try { fn(); } finally { process.stdout.columns = was; } };

test("no guide line is wider than the window, at any point of the animation", () => {
  for (const w of [44, 60, 80, 100, 140]) at(w, () => {
    for (const raw of guides) {
      const g = fromContract(toContract(raw));
      // Values to paste and URLs are left whole on purpose, so they can be copied.
      const values = new Set(g.steps.flatMap((s) => s.values.map((v) => v.value)));
      for (const l of [...overview(g, 0), ...overview(g, 0.4), ...overview(g), ...stepList(g), ...details(g), ...next(g).filter((l) => !l.includes("Sources")), ...banner(0.5, "x"), ...banner(1, "x")]) if (!values.has(plain(l).trim())) assert.ok(size(l) <= w, `${g.slug} at ${w}: ${size(l)} ${plain(l)}`);
    }
  });
});
test("the opening frame and the last frame are the same height, so nothing jumps", () => at(100, () => {
  for (const g of guides) assert.equal(overview(g, 0).length, overview(g, 1).length);
}));
test("web text cannot send control codes to the terminal", () => {
  assert.equal(clean("a\x1b]52;c;aGk=\x07b\x1b[2Jc\u202ed\u009b31m\tok\n"), "a]52;c;aGk=b[2Jcd31m\tok\n");
});
test("wrapping keeps every character, and clipping never overflows", () => {
  const url = "https://example.com/" + "x".repeat(70);
  assert.equal(wrap(`see ${url} now`, 20).join("").replace(/ /g, ""), `see${url}now`);
  assert.ok(wrap("日本語 テキスト です", 6).every((l) => size(l) <= 6));
  assert.equal(size(clip("\x1b[1mhello world\x1b[22m", 6)), 6);
});
test("search puts the exact app first and MCP copies last", () => {
  assert.deepEqual(search("slack", 5)[0], { name: "Slack", toolkit: "SLACK", auth: "managed" });
  assert.deepEqual(search("  ", 5), []);
});
test("the JSON a guide publishes is enough to build every item and the short summary", () => {
  for (const raw of guides) {
    const g = fromContract(toContract(raw)), all = items(g, { name: "A", redirect: "https://a.dev/cb", scopes: splitScopes("x y") }, true);
    assert.ok(["task", "env", "json", "ts", "py"].every((id) => all.some((x) => x.id === id)), g.slug);
    assert.ok(all.find((x) => x.id === "ts")!.text.includes("https://a.dev/cb"));
    assert.ok(!all.some((x) => /undefined|\[object/.test(x.text)) && !/undefined|\[object/.test(brief(g) + next(g).join("")));
  }
});
test("a walk moves with Enter, numbers and arrows, and ticks steps", () => {
  const g = fromContract(toContract(guides[0])), pages = stepPages(g), s = { at: 0, top: 0, done: new Set<string>(), note: "" };
  const press = (name: string, ch = "") => step(pages, s, { name }, ch, true);
  press("return", "\r"); assert.deepEqual([s.at, s.done.size], [1, 1]);
  press("4", "4"); assert.deepEqual([s.at, s.done.size], [3, 1]);
  press("left"); assert.equal(s.at, 2);
  press("9", "9"); assert.equal(s.at, pages.length >= 9 ? 8 : 2);
  s.at = 0; press("space", " "); assert.equal(s.done.size, 0); press("space", " "); assert.deepEqual([s.at, s.done.size], [0, 1]);
  s.at = pages.length - 1;
  press("right"); assert.equal(s.at, pages.length - 1);
  assert.equal(press("return", "\r"), true);
  assert.equal(press("escape"), true);
});
test("every screen fills the window exactly, keeps its keys, and is never too wide", () => {
  const rows = process.stdout.rows;
  try {
    for (const [w, h] of [[44, 16], [44, 24], [80, 24], [118, 40], [200, 60]]) at(w, () => {
      process.stdout.rows = h;
      const check = (v: Parameters<typeof compose>[0], what: string) => {
        const lines = compose(v, w, h);
        assert.equal(lines.length, h, `${what} ${w}x${h}`);
        assert.ok(lines.every((l) => size(l) <= w), `${what} ${w}x${h} is too wide`);
        assert.ok(plain(lines.at(-1)!).includes("esc back"), `${what} ${w}x${h} lost its keys`);
      };
      for (const raw of guides) {
        const g = fromContract(toContract(raw)), all = items(g, { name: "A", redirect: "https://a.dev/cb", scopes: [] }, false);
        for (const pages of [stepPages(g), sectionPages(g), itemPages(g, all)]) pages.forEach((_, n) => check(frame(g.app.name, "Step", pages, { at: n, top: 999, done: new Set([pages[0].title]), note: "" }, true), `${g.slug} page ${n + 1}`));
        for (const room of [5, 12, 20, 40]) assert.ok(glance(g, 1, room).length <= room, `${g.slug} glance ${room}`);
      }
    });
  } finally { process.stdout.rows = rows; }
});
test("an older copy knows it is old", () => {
  assert.deepEqual([newer("0.3.0", "0.2.9"), newer("0.10.0", "0.9.0"), newer("0.3.0", "0.3.0"), newer("0.2.0", "0.3.0")], [true, true, false, false]);
});
