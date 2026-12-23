import type { Guide } from "./schema";

/** The reader's own app name and domain. They stay in the browser or on the computer and are never sent anywhere. */
export type Yours = { name: string; domain: string };
export const NOBODY: Yours = { name: "", domain: "" };

/** "https://Acme.com/app" becomes "acme.com". Anything that is not a public domain becomes "". */
export function readDomain(raw: string) {
  const s = raw.trim();
  if (!s || /\s|@/.test(s)) return "";
  let host = "";
  try { host = new URL(/^[a-z][a-z0-9+.-]*:\/\//i.test(s) ? s : `https://${s}`).host.toLowerCase().replace(/\.$/, ""); } catch { return ""; }
  return /^([a-z0-9]([a-z0-9-]*[a-z0-9])?\.)+(xn--[a-z0-9-]+|[a-z]{2,})$/.test(host) ? host : "";
}
/** Puts the name and domain where the placeholders are. Inside a link the name is escaped. */
export function fill(text: string, y: Yours) {
  const domain = readDomain(y.domain), name = y.name.trim();
  let s = domain ? text.replaceAll("YOUR_DOMAIN", () => domain) : text;
  if (name) s = s.replaceAll("YOUR_APP_NAME", () => (/^https?:\/\/\S+$/.test(text) ? encodeURIComponent(name) : name));
  return s;
}
/** Fills the steps only. Quotes and sources stay as the provider wrote them. */
export function personalise<T extends { steps?: unknown }>(g: T, y: Yours): T {
  if (!Array.isArray(g.steps) || !(y.name.trim() || y.domain.trim())) return g;
  type S = Partial<Guide["steps"][number]> | undefined;
  return { ...g, steps: (g.steps as S[]).map((s) => s && { ...s, ...(s.detail && { detail: fill(s.detail, y) }), ...(s.agentPrompt && { agentPrompt: fill(s.agentPrompt, y) }), ...(s.values && { values: s.values.map((v) => v && { ...v, ...(v.value && { value: fill(v.value, y) }) }) }) }) };
}
/** One callback for the whole guide: the one its steps say to register, because the two must match exactly. */
export function callback(g: Pick<Guide, "steps">, y: Yours) {
  const mine = readDomain(y.domain), hosts = ["your_domain", mine].filter(Boolean);
  const said = g.steps.flatMap((s) => s.values).find((v) => /redirect|callback/i.test(v.label) && /^https:\/\/\S+$/.test(v.value) && URL.canParse(v.value) && hosts.includes(new URL(v.value).host.toLowerCase()));
  return fill(said?.value || "https://YOUR_DOMAIN/oauth/callback", y);
}
