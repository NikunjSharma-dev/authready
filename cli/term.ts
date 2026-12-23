/** Terminal drawing with no dependencies: colour, wrapping, and a region that redraws in place. */
const out = process.stdout, env = process.env;
export const io = {
  pretty: !!out.isTTY && env.TERM !== "dumb",
  motion: !!out.isTTY && env.TERM !== "dumb" && !env.CI && !env.CLAUDECODE,
  depth: env.NO_COLOR || env.TERM === "dumb" || !(out.isTTY || env.FORCE_COLOR) ? 0 : /truecolor|24bit/.test(env.COLORTERM || "") ? 24 : 8,
  get width() { return Math.max(40, Math.min(out.columns || 80, 118)); },
  get rows() { return out.rows || 24; },
};

export type Style = (s: string) => string;
const rgb = (hex: string) => [1, 3, 5].map((n) => parseInt(hex.slice(n, n + 2), 16));
const cube = (hex: string) => { const [r, g, b] = rgb(hex).map((v) => Math.round((v / 255) * 5)); return 16 + 36 * r + 6 * g + b; };
const code = (hex: string, ground: 38 | 48) => (io.depth === 24 ? `\x1b[${ground};2;${rgb(hex).join(";")}m` : `\x1b[${ground};5;${cube(hex)}m`);
export const fg = (hex: string): Style => (s) => (io.depth && s ? `${code(hex, 38)}${s}\x1b[39m` : s);
export const on = (back: string, front: string): Style => (s) => (io.depth && s ? `${code(back, 48)}${code(front, 38)}${s}\x1b[39;49m` : s);
const sgr = (a: number, b: number): Style => (s) => (io.depth && s ? `\x1b[${a}m${s}\x1b[${b}m` : s);
export const bold = sgr(1, 22), dim = sgr(2, 22), under = sgr(4, 24);

/* Same meaning as the website: blue is work you can do now, amber is waiting and nothing else.
   These shades stay readable on dark and light terminals. */
export const HEX = { blue: "#5b86ff", deep: "#0007cd", pale: "#8db8ff", amber: "#e39a1c", green: "#2fae7c", red: "#e2556f", violet: "#9a86e8", grey: "#8a8a8a", white: "#d6d6d6", black: "#0f0f0f" };
export const blue = fg(HEX.blue), amber = fg(HEX.amber), green = fg(HEX.green), red = fg(HEX.red), violet = fg(HEX.violet), grey = fg(HEX.grey);
export const block = { agent: on(HEX.deep, "#ffffff"), together: on(HEX.pale, HEX.black), you: on(HEX.white, HEX.black), provider: on(HEX.amber, HEX.black) };
export const mix = (a: string, b: string, t: number) => { const x = rgb(a), y = rgb(b); return `#${x.map((v, i) => Math.round(v + (y[i] - v) * Math.max(0, Math.min(1, t))).toString(16).padStart(2, "0")).join("")}`; };

/** Guide text comes from the web, so nothing in it may reach the terminal as a control code. */
export const clean = (s: string) => s.replace(/\r\n?/g, "\n").replace(/[\u0000-\u0008\u000b-\u001f\u007f-\u009f\u200e\u200f\u202a-\u202e\u2066-\u2069]/g, "");
export function cleanAll<T>(v: T): T {
  if (typeof v === "string") return clean(v) as T;
  if (Array.isArray(v)) return v.map(cleanAll) as T;
  if (v && typeof v === "object") return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, cleanAll(x)])) as T;
  return v;
}

const ANSI = /\x1b\[[0-9;?]*[A-Za-z]/g;
export const plain = (s: string) => s.replace(ANSI, "");
const wide = (c: string) => /[\u1100-\u115f\u2e80-\ua4cf\uac00-\ud7a3\uf900-\ufaff\ufe30-\ufe6f\uff00-\uff60\uffe0-\uffe6]|\p{Emoji_Presentation}/u.test(c);
export const size = (s: string) => { let n = 0; for (const c of plain(s)) n += /\p{Mn}|\u200d|\ufe0f/u.test(c) ? 0 : wide(c) ? 2 : 1; return n; };
export const pad = (s: string, w: number) => s + " ".repeat(Math.max(0, w - size(s)));

/** Cuts a styled line without cutting a colour code in half. */
export function clip(s: string, w: number) {
  if (size(s) <= w) return s;
  let n = 0, r = "";
  for (const part of s.split(/(\x1b\[[0-9;?]*[A-Za-z])/)) {
    if (part.startsWith("\x1b[")) { r += part; continue; }
    for (const c of part) { const k = size(c); if (n + k > w - 1) { if (n < w) { r += "…"; n = w; } break; } r += c; n += k; }
  }
  return r;
}
/** Wraps plain text. Style each line afterwards, so no colour runs across a line break. */
export function wrap(text: string, w: number): string[] {
  return text.split("\n").flatMap((p) => {
    const lines: string[] = [];
    let line = "";
    for (let word of p.split(/\s+/).filter(Boolean)) {
      while (size(word) > w) { // a long URL
        if (line) { lines.push(line); line = ""; }
        let head = ""; for (const c of word) { if (size(head + c) > w) break; head += c; }
        lines.push(head); word = word.slice(head.length);
      }
      if (line && size(line) + 1 + size(word) > w) { lines.push(line); line = word; } else line = line ? `${line} ${word}` : word;
    }
    return [...lines, line];
  });
}
export const indent = (lines: string[], by = 2) => lines.map((l) => (l ? " ".repeat(by) + l : ""));

export const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
export const print = (lines: string | string[]) => { out.write(`${Array.isArray(lines) ? lines.join("\n") : lines}\n`); };

/** A block of lines that redraws in place. Finished output stays in the scrollback. */
export class Region {
  private last = 0;
  draw(lines: string[]) {
    const fit = lines.slice(-(io.rows - 1)).map((l) => clip(l, io.width));
    out.write(`\x1b[?2026h\x1b[?25l${this.last ? `\x1b[${this.last}A` : ""}\r${fit.map((l) => `\x1b[2K${l}\n`).join("")}\x1b[0J\x1b[?2026l`);
    this.last = fit.length;
  }
  clear() { if (this.last) out.write(`\x1b[${this.last}A\r\x1b[0J`); this.last = 0; out.write("\x1b[?25h"); }
  keep() { this.last = 0; out.write("\x1b[?25h"); }
}
const restore = () => { if (out.isTTY) out.write("\x1b[?25h\x1b[0m"); if (process.stdin.isTTY) process.stdin.setRawMode?.(false); };
/** Puts the cursor and keyboard back however the program ends. Only the command calls this, never the website. */
export function guard() {
  process.on("exit", restore);
  for (const [s, n] of [["SIGINT", 130], ["SIGTERM", 143]] as const) process.on(s, () => process.exit(n));
}

/** Plays a drawing from 0 to 1, then leaves the last frame on screen. */
export async function play(frame: (p: number) => string[], ms: number) {
  if (!io.motion || frame(1).length >= io.rows) return print(frame(1));
  const r = new Region(), t0 = Date.now();
  for (let p = 0; p < 1; ) { p = Math.min(1, (Date.now() - t0) / ms); r.draw(frame(1 - (1 - p) ** 3)); await sleep(24); }
  r.keep();
}
/** Renders with a fixed colour depth. The website uses it to show the CLI's own output. */
export function atDepth<T>(depth: 0 | 24, draw: () => T): T { const was = io.depth; io.depth = depth; try { return draw(); } finally { io.depth = was; } }
