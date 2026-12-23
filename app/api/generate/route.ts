import { revalidatePath } from "next/cache";
import { resolveApp, runAgent } from "@/lib/agent";
import { weaker } from "@/lib/review";
import type { RunEvent } from "@/lib/schema";
import { getGuide, libraryGuides, saveGuide, sameApp, slugify, takeRunSlot, crossSite } from "@/lib/store";

export const maxDuration = 300;

export async function POST(req: Request) {
  if (crossSite(req)) return Response.json({ error: "Open AuthReady to start research." }, { status: 403 });
  const body = await req.json().catch(() => ({}));
  const q = String(body.q || "").trim().slice(0, 120);
  if (q.length < 2) return Response.json({ error: "Enter an app name or website" }, { status: 400 });
  if (/^(https?:\/\/)?(\[|\d{1,3}(\.\d{1,3}){3}|localhost)/i.test(q)) return Response.json({ error: "Enter an app name or public website" }, { status: 400 });
  const enc = new TextEncoder();
  let open = true;
  const stream = new ReadableStream({
    async start(ctl) {
      const emit = (e: RunEvent) => { if (open) try { ctl.enqueue(enc.encode(JSON.stringify(e) + "\n")); } catch { open = false; } };
      const deadline = setTimeout(() => { emit({ t: "error", text: "The research took too long and was stopped. Try again." }); open = false; try { ctl.close(); } catch {} }, 270_000);
      const beat = setInterval(() => { if (open) try { ctl.enqueue(enc.encode("\n")); } catch { open = false; } }, 10_000);
      try {
        emit({ t: "step", id: "app", text: `Working out which app "${q}" is`, state: "run" });
        const options = await resolveApp(q);
        if (!options.length) return emit({ t: "error", text: `We could not find a product called "${q}". Try its website address.` });
        if (options.length > 1 && !body.picked) return emit({ t: "choose", options: options.map(({ name, domain, about }) => ({ name, domain, about })) });
        const app = options[0];
        emit({ t: "step", id: "app", text: `${app.name}, ${app.domain}`, state: "done" });
        let slug = slugify(app.name);
        const have = await getGuide(slug);
        if (have && !body.fresh && sameApp(have.app.domain, app.domain)) return emit({ t: "done", slug });
        const slot = await takeRunSlot(req);
        if (slot !== "ok") return emit({ t: "error", text: slot === "person" ? "You have used your live research for today, so others can try it too. The ready guides still work." : "Today's limit for live research is used up. The ready guides still work." });
        const guide = await runAgent(app, emit);
        const isLibrary = (await libraryGuides()).some((g) => g.slug === slug);
        if (isLibrary) slug += "-live";
        else if (have && !sameApp(have.app.domain, app.domain)) slug = slugify(app.domain);
        // The free model has weak runs. One of those must not replace a better guide that people already use.
        const before = have?.slug === slug ? have : await getGuide(slug);
        if (before && weaker(guide, before)) emit({ t: "step", id: "kept", text: "This run found less than the last one, so the earlier guide was kept", state: "warn" });
        else {
          await saveGuide({ ...guide, slug });
          revalidatePath("/");
        }
        emit({ t: "done", slug });
      } catch (e) {
        console.error("run failed", e);
        emit({ t: "error", text: /unavailable/.test((e as Error).message) ? (e as Error).message : "The research stopped before it finished. The model or a source was too slow. Try again." });
      } finally {
        clearInterval(beat);
        clearTimeout(deadline);
        open = false;
        try { ctl.close(); } catch {}
      }
    },
    cancel() { open = false; },
  });
  return new Response(stream, { headers: { "content-type": "application/x-ndjson; charset=utf-8", "cache-control": "no-store", "x-accel-buffering": "no" } });
}
