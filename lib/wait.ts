import type { Draft } from "./schema";

const WORDS: Record<string, number> = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17, eighteen: 18, nineteen: 19 };
const TENS: Record<string, number> = { twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90 };
/** "forty-seven days" must read as 47, not as the 7 at the end of it. */
const digits = (text: string) => text.replace(new RegExp(`\\b(${Object.keys(TENS).join("|")})(?:[\\s-](one|two|three|four|five|six|seven|eight|nine))?\\b`, "gi"), (_, t: string, u?: string) => String(TENS[t.toLowerCase()] + (u ? WORDS[u.toLowerCase()] : 0)));
const UNIT: Record<string, number> = { hour: 1 / 24, day: 1, week: 7, month: 30 };

/** Every length of time in a passage, in days. "10+ weeks" gives 70, and 10 business days give 14. */
export function daysIn(text: string) {
  const re = /\b(\d+(?:\.\d+)?|an?|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen)\b\s*\+?(?:\s*(?:-|–|to)\s*(\d+)\s*\+?)?[\s-]*(full |whole |calendar |business |working )?(hour|day|week|month)s?\b/gi;
  return [...digits(text).matchAll(re)].flatMap((m) => {
    const size = UNIT[m[4].toLowerCase()] * (/business|working/i.test(m[3] || "") ? 1.4 : 1);
    return [WORDS[m[1].toLowerCase()] || m[1], ...(m[2] ? [m[2]] : [])].map((n) => Number(n) * size);
  });
}

/** "Within 10 business days" is up to 14 on a calendar. Models tend to store the plain 10. */
export function calendarDays(w: Pick<Draft["wait"], "documented" | "minDays" | "maxDays">) {
  const m = w.documented?.text.match(/\b(within|up to)?\s*(\d+) (?:business|working) days\b/i), n = Number(m?.[2]);
  if (!m || w.maxDays !== n) return;
  if (w.minDays === n) w.minDays = m[1] ? null : Math.round(n * 1.4);
  w.maxDays = Math.round(n * 1.4);
}

/** The longest wait a developer reported. A number counts only if the claim and its quote both contain it. */
export function longestReport(w: Pick<Draft["wait"], "reports">) {
  const all = w.reports.flatMap((r) => {
    const quoted = r.evidence.flatMap((e) => daysIn(e.quote));
    return daysIn(r.text).filter((d) => quoted.some((q) => Math.abs(q - d) < 0.5));
  });
  return all.length ? Math.max(...all) : null;
}

/** A developer repeating what the provider says is not a report of their own wait. */
export const quotesProvider = (text: string, app: string) => {
  const name = app.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`\\bwe conduct app reviews|\\b(website|docs|documentation|banner|page|${name}( team| staff)?)\\b[^.]{0,30}\\b(says?|notes?|states?|warns?|displays?|displayed|aims?|estimates?)\\b`, "i").test(text);
};

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
/** Models guess dates. Keep one only if its year is on the page, else use the page's own publication date. */
export function reportDate(when: string | null, page: string) {
  const year = when?.match(/\b20\d\d\b/)?.[0];
  if (year && page.includes(year)) return when;
  const p = page.match(/^Page published (\d{4})-(\d{2})/);
  return p ? `thread from ${MONTHS[Number(p[2]) - 1]} ${p[1]}` : null;
}
