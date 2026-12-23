import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import path from "node:path";
import { NOBODY, readDomain, type Yours } from "../lib/yours";
import { keys } from "./stage";
import { blue, bold, clip, dim, grey, io, red } from "./term";

/** Your app name and domain, kept on this computer. Nothing here is sent anywhere. */
export const DIR = path.join(process.env.XDG_CONFIG_HOME || path.join(homedir(), ".config"), "authready");
const FILE = path.join(DIR, "me.json");
export function me(): Yours { try { const v = JSON.parse(readFileSync(FILE, "utf8")); return { name: String(v?.name || ""), domain: readDomain(String(v?.domain || "")) }; } catch { return NOBODY; } }
export function remember(y: Yours) { mkdirSync(DIR, { recursive: true }); writeFileSync(FILE, JSON.stringify(y)); }
export const about = (y: Yours) => [y.domain, y.name].filter(Boolean).join(", ") || "fills in YOUR_DOMAIN everywhere";

/** Two fields and a preview. Returns null when nothing should change. */
export function edit(was: Yours, preview: (y: Yours) => string): Promise<Yours | null> {
  const text = [was.domain, was.name], names = ["Your domain", "App name"], hints = ["acme.com", "My agent"];
  let at = 0, problem = "";
  const now = (): Yours => ({ domain: readDomain(text[0]), name: text[1].trim() });
  return keys<Yours | null>(() => {
    const w = Math.min(io.width - 4, 76), y = now();
    return { id: "me", crumb: "Make it yours", body: ["", `  ${bold("Make it yours")}`, `  ${dim(clip("Fills in every URL, config and prompt. It stays on this computer.", w))}`, "",
      ...names.flatMap((n, i) => [`  ${i === at ? blue(n) : grey(n)}`, `  ${i === at ? blue("❯") : " "} ${clip(text[i], w - 4) || ""}${i === at ? blue("▏") : ""}${text[i] ? "" : dim(hints[i])}`, ""]),
      problem ? `  ${red(problem)}` : `  ${grey("Redirect URL")}`, ...(problem ? [] : [`  ${blue(clip(preview(y), w))}`])],
      foot: [dim(`enter ${at ? "save" : "next"}   ↑↓ choose   esc cancel`)] };
  }, (k, ch) => {
    if (k.name === "escape") return null;
    if (k.name === "up" || k.name === "down" || k.name === "tab") { at = 1 - at; return; }
    if (k.name === "return") {
      if (text[0].trim() && !readDomain(text[0])) { at = 0; problem = "Enter a domain, such as acme.com."; return; }
      if (!at) { at = 1; return; }
      return now();
    }
    problem = "";
    if (k.name === "backspace") text[at] = [...text[at]].slice(0, -1).join("");
    else if (!k.ctrl && /^[^\u0000-\u001f\u007f]+$/.test(ch) && text[at].length < (at ? 35 : 120)) text[at] = (text[at] + ch).slice(0, at ? 35 : 120);
  });
}
