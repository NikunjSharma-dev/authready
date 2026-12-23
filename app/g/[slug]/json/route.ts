import { toContract } from "@/lib/format";
import { getGuide } from "@/lib/store";

export async function GET(_req: Request, { params }: { params: Promise<{ slug: string }> }) {
  const g = await getGuide((await params).slug);
  const type = { "content-type": "application/json; charset=utf-8" };
  if (!g) return new Response(JSON.stringify({ error: "Guide not found" }), { status: 404, headers: type });
  return new Response(JSON.stringify(toContract(g), null, 2), { headers: { ...type, "cache-control": "public, max-age=300" } });
}
