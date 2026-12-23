/** One row of Composio's catalogue: name, toolkit ID, and 1 if Composio runs a shared app. */
export type Row = readonly [name: string, id: string, managed: number];
export const nameKey = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "");
export const isSite = (q: string) => /^(https?:\/\/)?[\w-]+(\.[\w-]+)+([/?#]|$)/i.test(q.trim());

/** Words people add to an app's name that say nothing about which app it is. */
const EXTRA = /\b(?:oauth2?|o-?auth|apps?|login|log in|sign ?in|api|apis|guide|setup|integration|connector|please|the|for|my|how to|connect|get|with|to)\b/gi;
export const bare = (q: string) => q.replace(EXTRA, " ").replace(/\s+/g, " ").trim();

/** Edits between two words. Swapping two neighbours counts as one, because that is how people mistype. */
export function edits(a: string, b: string) {
  let two: number[] = [], one = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const row = [i];
    for (let j = 1; j <= b.length; j++) {
      row[j] = Math.min(one[j] + 1, row[j - 1] + 1, one[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) row[j] = Math.min(row[j], two[j - 2] + 1);
    }
    [two, one] = [one, row];
  }
  return one[b.length];
}

const mcp = (r: Row) => (/_MCP$/.test(r[1]) ? 1 : 0);
/** The catalogue row with this exact name, ignoring case, spaces and punctuation. */
export function exact(q: string, rows: readonly Row[]): Row | undefined {
  const k = nameKey(q);
  return k ? rows.filter((r) => nameKey(r[0]) === k).sort((a, b) => mcp(a) - mcp(b))[0] : undefined;
}
/**
 * Known apps a name was probably meant to be. Empty when the name is already known, is a website, or is close to nothing,
 * so an unfamiliar app goes straight to research. Short names need a closer match, because so many words are near them.
 */
export function closeNames(q: string, rows: readonly Row[], max = 3): Row[] {
  if (isSite(q) || exact(q, rows)) return [];
  const short = bare(q), same = short && nameKey(short) !== nameKey(q) ? exact(short, rows) : undefined;
  if (same) return [same];
  const k = nameKey(short || q);
  if (k.length < 4) return [];
  const far = k.length < 6 ? 1 : 2, seen = new Set<string>();
  return rows
    .map((r) => ({ r, key: nameKey(r[0]) }))
    .filter(({ key }) => key.length > 2 && Math.abs(key.length - k.length) <= far)
    .map(({ r, key }) => ({ r, key, d: edits(k, key) }))
    // Four letters are only enough for a missing one, such as "slak". Kite is not Kit, and Loom is not Zoom.
    .filter(({ key, d }) => d <= far && (key[0] === k[0] || (key[0] === k[1] && key[1] === k[0])) && (k.length > 4 || key.length > 4))
    .sort((a, b) => a.d - b.d || mcp(a.r) - mcp(b.r) || b.r[2] - a.r[2] || a.r[0].length - b.r[0].length)
    .filter(({ key }) => !seen.has(key) && !!seen.add(key))
    .slice(0, max).map(({ r }) => r);
}
