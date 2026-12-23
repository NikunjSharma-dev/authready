/** The full-screen app: it takes over the window, pins a title and the keys, and gives the terminal back untouched. */
import { emitKeypressEvents } from "node:readline";
import pkg from "./package.json";
import { blue, bold, clip, dim, grey, io, print, size } from "./term";

export type View = {
  /** A new id replays the entrance animation. */
  id: string; crumb?: string;
  /** Stays under the title. */ top?: string[];
  body: string[];
  /** Stays above the keys. */ low?: string[];
  foot: string[];
  scroll?: { top: number }; center?: boolean;
};
export type Key = { name?: string; ctrl?: boolean; sequence?: string };
const out = process.stdout;
let live = false, bye: () => string[] = () => [];

/** Exactly `rows` lines, none wider than `cols`. Kept apart from the terminal so it can be tested. */
export function compose(v: View, cols: number, rows: number): string[] {
  const wide = Math.min(cols, io.width), left = " ".repeat(Math.max(0, Math.floor((cols - wide) / 2))), rule = grey("─".repeat(cols));
  const name = `  ${blue("▪")} ${bold("AuthReady")}${v.crumb ? dim(`  ${v.crumb}`) : ""}`, version = dim(`${pkg.version}  `);
  const inner = cols - left.length * 2, title = clip(name, inner - size(version) - 1);
  const head = [left + title + " ".repeat(Math.max(1, inner - size(title) - size(version))) + version, rule];
  const foot = [rule, ...v.foot.map((l) => `${left}  ${l}`)], top = v.top || [], low = v.low || [];
  const room = Math.max(1, rows - head.length - foot.length - top.length - low.length);
  let body = v.body;
  if (body.length > room) {
    const s = v.scroll || { top: 0 }, show = Math.max(1, room - 1);
    s.top = Math.max(0, Math.min(s.top, body.length - show));
    body = [...body.slice(s.top, s.top + show), ...(room > 1 ? [dim(`  ${v.scroll ? "↑↓ scroll" : "Make the window taller to see it all"}  ${s.top + show} of ${body.length} lines`)] : [])];
  } else {
    if (v.scroll) v.scroll.top = 0;
    const above = v.center ? Math.floor((room - body.length) / 2) : 0;
    body = [...Array(above).fill(""), ...body, ...Array(room - body.length - above).fill("")];
  }
  const middle = [...top, ...body, ...low].slice(0, Math.max(0, rows - head.length - foot.length));
  return [...head, ...middle.map((l) => left + l), ...foot].slice(0, rows).map((l) => clip(l, cols));
}
/** Rows left for the body once the title, the keys and everything pinned are drawn. */
export const space = (pinned: number, foot = 1) => Math.max(1, io.rows - 3 - foot - pinned);
const paint = (v: View) => out.write(`\x1b[?2026h\x1b[?25l\x1b[H${compose(v, out.columns || 80, io.rows).map((l) => `\x1b[2K${l}`).join("\r\n")}\x1b[?2026l`);

export function enter(goodbye: () => string[]) { bye = goodbye; if (live) return; live = true; out.write("\x1b[?1049h\x1b[2J\x1b[H\x1b[?25l"); }
/** Back to the terminal as it was. Safe to call twice. */
export function leave() { if (!live) return; live = false; out.write("\x1b[?1049l\x1b[?25h\x1b[0m"); if (process.stdin.isTTY) process.stdin.setRawMode(false); process.stdin.pause(); }
export function quit(code = 0): never { const said = bye(), was = live; leave(); if (was && said.length) print(said); process.exit(code); }

/** Runs one screen until `on` returns a value. Ctrl+C twice always leaves, like other full-screen tools. */
export function keys<T>(view: (p: number) => View, on: (k: Key, ch: string) => T | undefined, opts: { ms?: number; tick?: number; until?: Promise<T> } = {}): Promise<T> {
  const input = process.stdin, ms = io.motion ? opts.ms || 0 : 0;
  let id = "", t0 = 0, warned = 0, frame: NodeJS.Timeout | undefined;
  const draw = () => {
    clearTimeout(frame);
    const fresh = view(1);
    if (fresh.id !== id) { id = fresh.id; t0 = Date.now(); }
    const t = ms ? Math.min(1, (Date.now() - t0) / ms) : 1, v = t < 1 ? view(1 - (1 - t) ** 3) : fresh;
    paint(Date.now() - warned < 1500 ? { ...v, foot: [bold("Press Ctrl+C again to exit"), ...v.foot.slice(1)] } : v);
    if (t < 1) frame = setTimeout(draw, 24); else if (opts.tick) frame = setTimeout(draw, opts.tick);
  };
  emitKeypressEvents(input);
  input.setRawMode(true); input.resume();
  return new Promise((done, fail) => {
    const end = () => { clearTimeout(frame); input.off("keypress", press); out.off("resize", draw); };
    const press = (ch: string | undefined, k: Key) => {
      if (k.ctrl && k.name === "d") { end(); quit(); }
      if (k.ctrl && k.name === "c") {
        if (Date.now() - warned < 1500) { end(); quit(); }
        warned = Date.now(); draw(); setTimeout(() => { if (warned && Date.now() - warned >= 1500) { warned = 0; if (input.listeners("keypress").includes(press)) draw(); } }, 1550).unref();
        return;
      }
      const v = on(k, ch || "");
      if (v === undefined) return draw();
      end(); done(v);
    };
    input.on("keypress", press); out.on("resize", draw);
    opts.until?.then((v) => { end(); done(v); }, (e) => { end(); fail(e); });
    draw();
  });
}
