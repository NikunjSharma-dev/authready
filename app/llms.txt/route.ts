import { getGuide, libraryGuides, liveGuides } from "@/lib/store";

export const revalidate = 3600;
export async function GET() {
  const host = process.env.VERCEL_PROJECT_PRODUCTION_URL;
  const base = host ? `https://${host}` : "http://localhost:3000";
  const lib = await libraryGuides();
  const extra = await Promise.all((await liveGuides()).filter((l) => !lib.some((g) => g.slug === l.slug.replace(/-live$/, ""))).slice(0, 50).map((l) => getGuide(l.slug)));
  const row = (g: { slug: string; app: { name: string }; headline: string }) => `- [${g.app.name}](${base}/g/${g.slug}.md) ([JSON](${base}/g/${g.slug}.json)): ${g.headline}`;
  return new Response(`# AuthReady\n\n> Guides to creating an OAuth app with a provider and getting it approved. Each claim is marked tested, documented, reported or unverified. Each guide is available as Markdown (.md) and JSON (.json).\n\n## Command line\n\nA person installs it once:\n\n    npm i -g ${base}/cli.tgz\n\nThen print a short guide, researching the app live if there is none (allow 180 seconds):\n\n    authready guide <app> --brief\n\nPrint the skill that explains every command to a coding agent:\n\n    authready agent\n\n## Library\n\n${lib.map(row).join("\n")}\n\n## Researched live, not reviewed by a person\n\n${extra.flatMap((g) => (g ? [row(g)] : [])).join("\n")}\n`, { headers: { "content-type": "text/plain; charset=utf-8" } });
}
