import { spawnSync } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import path from "node:path";
import type { Guide } from "../lib/schema";
import { keys } from "./home";
import { items } from "./prep";
import { block, bold, clip, dim, green, grey, indent, io, print, wrap, type Style } from "./term";
import { sections, stepBody, url } from "./view";

/** One screen of a walk. `copy` is what the c key puts on the clipboard. */
export type Page = { title: string; body: string[]; tone?: Style; copy?: string; prompt?: string; link?: string };
type State = { at: number; top: number; done: Set<string>; note: string };

export const stepPages = (g: Guide): Page[] => g.steps.map((s, i) => ({
  title: s.title, tone: block[s.owner], body: stepBody(g, i, true), copy: s.values.map((v) => v.value).join("\n") || undefined, prompt: s.agentPrompt || undefined,
  link: g.consoleUrl && s.owner !== "provider" && ["create", "configure", "approve"].includes(s.phase) ? g.consoleUrl : `${url(g)}#step-${i + 1}`,
}));
export const sectionPages = (g: Guide): Page[] => sections(g).map((s) => ({ title: s.title, body: s.lines, link: `${url(g)}#requirements` }));
export const itemPages = (g: Guide, all: ReturnType<typeof items>): Page[] => all.map((x) => ({
  title: x.about, copy: x.text, link: x.id === "link" ? x.text : `${url(g)}#prepare`,
  body: [...(x.note ? [...wrap(x.note, io.width - 4).map(dim), ""] : []), ...x.text.split("\n").flatMap((l) => fold(l, io.width - 4)), "", dim(`Save it: authready prep ${g.slug} ${x.id} --out <file>`)],
}));

/** Keeps each key with its meaning when the window is narrow. */
const pack = (hints: string[], w: number) => hints.reduce<string[]>((rows, h) => { const l = rows.length - 1; if (l >= 0 && rows[l].length + 3 + h.length <= w) rows[l] += `   ${h}`; else rows.push(h); return rows; }, []);
/** Folds a long line at a space if there is one, and keeps the indentation of code. */
const fold = (l: string, w: number) => l.match(new RegExp(`.{1,${w}}(?:\\s|$)|.{1,${w}}`, "gu"))?.map((x) => x.trimEnd()) || [""];

/** Draws one page. Long pages scroll, so the top bar and the keys never leave the window. */
export function frame(name: string, word: string, pages: Page[], s: State, ticks: boolean) {
  const p = pages[s.at], w = io.width - 4, last = s.at === pages.length - 1;
  const chips = pages.map((x, i) => (i === s.at ? (x.tone || block.agent)(` ${i + 1} `) : ticks && s.done.has(x.title) ? green(" ✓ ") : grey(` ${i + 1} `)));
  const rows: string[] = [];
  const per = Math.max(1, Math.floor(w / 4));
  for (let i = 0; i < chips.length; i += per) rows.push(chips.slice(i, i + per).join(" "));
  const title = wrap(p.title, w).map(bold);
  const on = last ? "enter finish" : `enter ${ticks ? "done, next" : "next"}: ${pages[s.at + 1].title}`;
  const hints = [`1-${Math.min(9, pages.length)} jump`, "←→ browse", ...(p.copy ? [ticks ? "c copy values" : "c copy"] : []), ...(p.prompt ? ["p copy agent prompt"] : []), ...(p.link ? ["o open"] : []), "esc back"];
  const foot = [bold(clip(on, w)), ...pack(hints, w).map(dim), ...(s.note ? [green(clip(s.note, w))] : [])];
  const head = ["", `${bold(name)}  ${dim(`${word} ${s.at + 1} of ${pages.length}${ticks && s.done.size ? `, ${pages.filter((x) => s.done.has(x.title)).length} done` : ""}`)}`, "", ...rows, "", ...title];
  const room = Math.max(3, io.rows - 2 - head.length - foot.length - 2), over = p.body.length > room, show = over ? room - 1 : p.body.length;
  s.top = Math.max(0, Math.min(s.top, p.body.length - show));
  return indent([...head, ...p.body.slice(s.top, s.top + show), ...(over ? [dim(`↑↓ scroll  ${s.top + show} of ${p.body.length} lines`)] : []), "", ...foot]);
}

/** Moves the walk for one key. Returns true when it is over. Kept apart from the terminal so it can be tested. */
export function step(pages: Page[], s: State, key: { name?: string }, ch: string, ticks: boolean): boolean {
  s.note = "";
  const go = (n: number) => { s.at = Math.max(0, Math.min(pages.length - 1, n)); s.top = 0; };
  if (key.name === "escape" || key.name === "q") return true;
  if (/^[1-9]$/.test(ch) && Number(ch) <= pages.length) go(Number(ch) - 1);
  else if (key.name === "return" || key.name === "enter") { if (ticks) s.done.add(pages[s.at].title); if (s.at === pages.length - 1) return true; go(s.at + 1); }
  else if (key.name === "right") go(s.at + 1);
  else if (key.name === "left") go(s.at - 1);
  else if (key.name === "down") s.top++;
  else if (key.name === "up") s.top--;
  return false;
}

function copy(text: string) {
  const cmd = process.platform === "darwin" ? "pbcopy" : process.platform === "win32" ? "clip" : process.env.WAYLAND_DISPLAY ? "wl-copy" : "xclip";
  const r = spawnSync(cmd, cmd === "xclip" ? ["-selection", "clipboard"] : [], { input: text, stdio: ["pipe", "ignore", "ignore"], timeout: 2000 });
  return !r.error && r.status === 0;
}

/** Ticked steps, kept on this computer so a review that takes weeks can be picked up again. */
const FILE = path.join(process.env.XDG_CONFIG_HOME || path.join(homedir(), ".config"), "authready", "progress.json");
const read = (): Record<string, string[]> => { try { const v = JSON.parse(readFileSync(FILE, "utf8")); return v && typeof v === "object" ? v : {}; } catch { return {}; } };
export const ticked = (g: Guide) => { const v = read()[g.slug]; return new Set((Array.isArray(v) ? v : []).filter((t) => g.steps.some((s) => s.title === t))); };
function keep(slug: string, done: Set<string>) { try { mkdirSync(path.dirname(FILE), { recursive: true }); writeFileSync(FILE, JSON.stringify({ ...read(), [slug]: [...done] })); } catch {} }

export async function walk(g: Guide, word: string, pages: Page[], open: (url: string) => void, opts: { ticks?: boolean; at?: number } = {}) {
  if (!pages.length) return;
  const ticks = !!opts.ticks, done = ticks ? ticked(g) : new Set<string>();
  const first = opts.at ?? (ticks ? pages.findIndex((p) => !done.has(p.title)) : 0);
  const s: State = { at: Math.max(0, Math.min(pages.length - 1, first)), top: 0, done, note: "" };
  await keys<true>(() => frame(g.app.name, word, pages, s, ticks), (k, ch) => {
    const p = pages[s.at], n = done.size;
    if (step(pages, s, k, ch, ticks)) { if (ticks && done.size !== n) keep(g.slug, done); return true; }
    if (done.size !== n) keep(g.slug, done);
    if (ch === "c" && p.copy) s.note = copy(p.copy) ? "Copied." : "Could not reach the clipboard.";
    if (ch === "p" && p.prompt) s.note = copy(p.prompt) ? "Prompt copied. Paste it into your coding agent." : "Could not reach the clipboard.";
    if (ch === "o" && p.link) { open(p.link); s.note = "Opened in your browser."; }
  });
  if (ticks && g.steps.every((x) => done.has(x.title))) print(`\n  ${green("✓")} All ${g.steps.length} ${g.app.name} steps are ticked.`);
}
