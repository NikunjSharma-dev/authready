import { crossSite, getGuide, takeRunSlot } from "@/lib/store";
import { unstick } from "@/lib/unstick";

export const maxDuration = 180;

export async function POST(req: Request) {
  if (crossSite(req)) return Response.json({ error: "Open AuthReady to use this." }, { status: 403 });
  const body = await req.json().catch(() => ({}));
  const problem = String(body.problem || "").trim().slice(0, 4000);
  if (problem.length < 6) return Response.json({ error: "Paste the error or message you got." }, { status: 400 });
  const g = await getGuide(String(body.slug || ""));
  if (!g) return Response.json({ error: "We don't have that guide." }, { status: 404 });
  try {
    if ((await takeRunSlot(req, "help", 60, 20)) !== "ok") return Response.json({ error: "Today's limit for this is used up. The fixes in the guide still apply." }, { status: 429 });
    const answer = await unstick(g, problem);
    if (!answer) return Response.json({ error: `That doesn't look like a problem with a ${g.app.name} OAuth app. Paste the exact error or the reviewer's message.` }, { status: 422 });
    return Response.json(answer);
  } catch (e) {
    console.error("unstick failed", (e as Error).message);
    return Response.json({ error: "We could not finish looking into this. Try again in a moment." }, { status: 502 });
  }
}
