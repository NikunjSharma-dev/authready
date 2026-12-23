import { card, size } from "@/lib/card";
import { mins, waitText } from "@/lib/format";
import { getGuide } from "@/lib/store";

export const alt = "How much work this OAuth app takes, and how long approval takes";
export { size };
export const contentType = "image/png";
export const revalidate = 86400;
export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  const g = await getGuide((await params).slug);
  if (!g) return card({ title: "We don't have that guide yet", sub: "Type the app's name and an agent will research it." });
  return card({ title: `${g.app.name} OAuth app`, sub: g.headline.length > 170 ? `${g.headline.slice(0, g.headline.lastIndexOf(" ", 165))}…` : g.headline, work: mins(g.handsOn.minMinutes, g.handsOn.maxMinutes), wait: waitText(g.wait), waits: g.wait.kind === "review" || g.wait.kind === "partner" });
}
