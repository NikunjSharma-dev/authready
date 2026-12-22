import { get, list, put } from "@vercel/blob";
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import type { Guide } from "./schema";

const DIR = path.join(process.cwd(), "data/guides");
const okSlug = (s: string) => /^[a-z0-9][a-z0-9-]{0,60}$/.test(s);
const hasBlob = () => !!process.env.BLOB_READ_WRITE_TOKEN;

export const slugify = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 50) || "app";

export async function libraryGuides(): Promise<Guide[]> {
  const files = (await readdir(DIR).catch(() => [])).filter((f) => f.endsWith(".json"));
  return Promise.all(files.map(async (f) => JSON.parse(await readFile(path.join(DIR, f), "utf8"))));
}

export async function getGuide(slug: string): Promise<Guide | null> {
  if (!okSlug(slug)) return null;
  try {
    return JSON.parse(await readFile(path.join(DIR, slug + ".json"), "utf8"));
  } catch {}
  if (!hasBlob()) return null;
  try {
    const r = await get(`guides/${slug}.json`, { access: "private" });
    return r?.stream ? await new Response(r.stream).json() : null;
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

/** Counts runs per day in storage, so the cap holds across server instances. */
export async function takeRunSlot(kind = "runs", cap = Number(process.env.DAILY_RUN_CAP || 80)) {
  if (!hasBlob()) return true;
  const day = new Date().toISOString().slice(0, 10);
  const r = await list({ prefix: `${kind}/${day}/`, limit: 1000 });
  if (r.blobs.length >= cap) return false;
  await put(`${kind}/${day}/run.txt`, "1", { access: "private", addRandomSuffix: true });
  return true;
}
