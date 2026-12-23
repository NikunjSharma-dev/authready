import { get, list, put } from "@vercel/blob";
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import type { Guide } from "./schema";
import { oneBlank } from "./yours";

const DIR = path.join(process.cwd(), "data/guides");
const okSlug = (s: string) => /^[a-z0-9][a-z0-9-]{0,60}$/.test(s);
const hasBlob = () => !!process.env.BLOB_READ_WRITE_TOKEN;

export const slugify = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 50) || "app";

/** notion.so and notion.com are one product. The name already matched, so compare only the brand part. */
export const sameApp = (a: string, b: string) => a.split(".").at(-2) === b.split(".").at(-2);

export async function libraryGuides(): Promise<Guide[]> {
  const files = (await readdir(DIR).catch(() => [])).filter((f) => f.endsWith(".json"));
  return Promise.all(files.map(async (f) => upgrade(JSON.parse(await readFile(path.join(DIR, f), "utf8")))));
}

/** Guides saved before 23 December used one "reported" field and had no automation or scope tiers. */
function upgrade(g: Guide): Guide {
  const w = g.wait as Guide["wait"] & { reported?: { text: string; evidence: Guide["needOwnApp"]["evidence"] } | null };
  if (!w.reports) {
    w.reports = w.reported ? [{ ...w.reported, when: null }] : [];
    if (g.labels["wait.reported"]) g.labels["wait.reports.0"] = g.labels["wait.reported"];
    delete g.labels["wait.reported"];
    delete w.reported;
    w.notice = null;
  }
  g.scopeTiers ??= [];
  g.automation ??= { route: "console_only", summary: { text: "This guide was made before we checked for app manifests and creation APIs. Research it again to find out.", evidence: [] }, docUrl: null, starterScopes: [] };
  // Guides saved before protocol discovery used other names for the same facts.
  const old = g as Guide & { endpoints?: { authorizeUrl?: string; tokenUrl?: string; pkce?: string[]; register?: string; mcpRegister?: string } };
  if (old.endpoints) {
    const { authorizeUrl, tokenUrl, pkce, register, mcpRegister } = old.endpoints;
    g.discoveredMeta ??= { authorizeUrl, tokenUrl, pkceMethods: pkce, registrationEndpoint: register, mcpRegistrationEndpoint: mcpRegister };
    delete old.endpoints;
  }
  if ((g.automation.route as string) === "self_register") g.automation.route = "dcr";
  return oneBlank(g);
}

export async function getGuide(slug: string): Promise<Guide | null> {
  if (!okSlug(slug)) return null;
  try {
    return upgrade(JSON.parse(await readFile(path.join(DIR, slug + ".json"), "utf8")));
  } catch {}
  if (!hasBlob()) return null;
  try {
    const r = await get(`guides/${slug}.json`, { access: "private", useCache: false });
    return r?.stream ? upgrade(await new Response(r.stream).json()) : null;
  } catch {
    return null;
  }
}

export async function saveGuide(g: Guide) {
  if (!hasBlob()) throw new Error("No guide storage configured");
  await put(`guides/${g.slug}.json`, JSON.stringify(g), { access: "private", allowOverwrite: true, addRandomSuffix: false, contentType: "application/json" });
}

export async function liveGuides(): Promise<{ slug: string; at: string }[]> {
  if (!hasBlob()) return [];
  try {
    const r = await list({ prefix: "guides/", limit: 200 });
    return r.blobs
      .map((b) => ({ slug: b.pathname.slice(7, -5), at: new Date(b.uploadedAt).toISOString() }))
      .sort((a, b) => b.at.localeCompare(a.at));
  } catch {
    return [];
  }
}

/**
 * One small file per day holds the count. Listing blobs would cost more of the free plan's 2,000 monthly
 * operations, and going over that locks storage for 30 days. Two runs in the same instant may count as one.
 */
export async function takeRunSlot(kind = "runs", cap = Number(process.env.DAILY_RUN_CAP || 50)) {
  if (!hasBlob()) return true;
  const file = `counts/${kind}-${new Date().toISOString().slice(0, 10)}.json`;
  const r = await get(file, { access: "private", useCache: false }).catch(() => null);
  const n = r?.stream ? Number(await new Response(r.stream).text()) || 0 : 0;
  if (n >= cap) return false;
  await put(file, String(n + 1), { access: "private", allowOverwrite: true, addRandomSuffix: false, contentType: "application/json" });
  return true;
}

/** Composio toolkit ID to ready guide, so search can open one straight away. */
export const readyGuides = async () => Object.fromEntries((await libraryGuides()).flatMap((g) => (g.composio.toolkit ? [[g.composio.toolkit, g.slug]] : []))) as Record<string, string>;
