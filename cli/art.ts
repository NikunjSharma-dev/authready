import { bold, fg, HEX, io, mix } from "./term";

const GLYPH: Record<string, string[]> = {
  A: [" ## ", "#  #", "####", "#  #", "#  #"], U: ["#  #", "#  #", "#  #", "#  #", " ## "], T: ["###", " # ", " # ", " # ", " # "], H: ["#  #", "#  #", "####", "#  #", "#  #"],
  R: ["### ", "#  #", "### ", "# # ", "#  #"], E: ["####", "#   ", "### ", "#   ", "####"], D: ["### ", "#  #", "#  #", "#  #", "### "], Y: ["# #", "# #", " # ", " # ", " # "],
};
const word = "AUTHREADY", rows = [0, 1, 2, 3, 4].map((r) => [...word].map((c) => GLYPH[c][r]).join(" "));
const split = [..."AUTH"].reduce((n, c) => n + GLYPH[c][0].length + 1, 0);
const on = (r: number, c: number) => rows[r]?.[c] === "#";

/** A few days of work in blue, then weeks of waiting in amber. A light runs along it. */
export function days(width: number, p: number, light = -1) {
  const n = Math.floor(width / 2), work = Math.max(3, Math.round(n * 0.22));
  let s = "";
  for (let i = 0; i < n; i++) {
    const glow = light < 0 ? 0 : Math.max(0, 1 - Math.abs(i - light * (n + 8) + 4) / 5);
    s += i / n > p ? "  " : `${fg(mix(i < work ? HEX.blue : HEX.amber, "#ffffff", glow * 0.75))(glow > 0.6 ? "■" : "▪")} `;
  }
  return s;
}
export function banner(p: number, tagline: string): string[] {
  if (io.width < 46) return ["", `  ${bold("AuthReady")}`, `  ${tagline}`, ""];
  const edge = p * (rows[0].length + 10);
  const logo = [0, 2, 4].map((r) => {
    let s = "  ";
    for (let c = 0; c < rows[0].length; c++) {
      const a = on(r, c), b = on(r + 1, c), ch = a && b ? "█" : a ? "▀" : b ? "▄" : " ";
      if (c > edge) { s += " "; continue; }
      const near = p < 1 ? Math.max(0, 1 - (edge - c) / 9) : 0;
      s += ch === " " ? " " : c >= split ? fg(mix(HEX.blue, HEX.amber, near))(ch) : near ? fg(mix(HEX.grey, HEX.amber, near))(ch) : bold(ch);
    }
    return s;
  });
  return ["", ...logo, `  ${days(rows[0].length, p, p < 1 ? p : -1)}`, `  ${tagline}`, ""];
}
export const SPIN = "⠋⠙⠹⠸⠼⠴⠦⠧⠇⠏";
