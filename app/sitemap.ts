import type { MetadataRoute } from "next";
import { SITE } from "@/lib/site";
import { libraryGuides, liveGuides } from "@/lib/store";

// Once a day, because listing storage counts towards the free plan's monthly limit.
export const revalidate = 86400;
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const lib = await libraryGuides(), known = new Set(lib.map((g) => g.slug));
  const live = (await liveGuides()).filter((l) => !known.has(l.slug.replace(/-live$/, "")));
  return [{ url: SITE }, { url: `${SITE}/how-it-works` }, ...lib.map((g) => ({ url: `${SITE}/g/${g.slug}`, lastModified: g.createdAt })), ...live.map((l) => ({ url: `${SITE}/g/${l.slug}`, lastModified: l.at }))];
}
