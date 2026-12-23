import type { Draft } from "./schema";

const CODE = /^(build|implement|write|generate|exchange|handle|store|call|add (token|refresh|error|pkce))\b/i;
const CONSOLE = /\b(consoles?|dashboard|portal|marketplace|settings|tab|page|section|click|toggle|button|menu|sign in|log in)\b/i;

/** Work inside a provider's console needs a signed-in person, whatever the model says. Writing code does not. */
export function needsPerson(s: Pick<Draft["steps"][number], "title" | "detail" | "phase">) {
  if (s.phase === "approve") return true;
  if (s.phase !== "create" && s.phase !== "configure") return false;
  return !CODE.test(s.title) && CONSOLE.test(`${s.title} ${s.detail}`);
}
