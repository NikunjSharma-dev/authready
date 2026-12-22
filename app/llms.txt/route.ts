import { getGuide, libraryGuides, liveGuides } from "@/lib/store";

export const dynamic = "force-dynamic";
export async function GET(req: Request) {
  const base = new URL(req.url).origin;
  const lib = await libraryGuides();
  const extra = await Promise.all((await liveGuides()).filter((l) => !lib.some((g) => g.slug === l.slug)).slice(0, 50).map((l) => getGuide(l.slug)));
  const row = (g: { slug: string; app: { name: string }; headline: string }) => `- [${g.app.name}](${base}/g/${g.slug}.md): ${g.headline}`;
  return new Response(`# AuthReady\n\n> Guides to creating an OAuth app with a provider and getting it approved. Each claim is marked tested, documented, reported or unverified.\n\n## Library\n\n${lib.map(row).join("\n")}\n\n## Researched live, not reviewed by a person\n\n${extra.flatMap((g) => (g ? [row(g)] : [])).join("\n")}\n`, { headers: { "content-type": "text/plain; charset=utf-8" } });
}
