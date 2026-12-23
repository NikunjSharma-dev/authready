import { brief, next, overview } from "@/cli/view";
import { atDepth } from "@/cli/term";
import type { Guide } from "@/lib/schema";
import { Copy } from "./Guide";
import Screen from "./Screen";

type Span = { text: string; color?: string; back?: string; bold?: boolean; dim?: boolean; under?: boolean };

/** Reads the colour codes our own CLI writes, so the page shows its real output and cannot drift from it.
    The web font has no half block, so that one is painted. */
function spans(line: string): Span[] {
  const out: Span[] = [];
  let s: Omit<Span, "text"> = {};
  for (const part of line.split(/(\x1b\[[\d;]*m)/)) {
    const c = part.match(/^\x1b\[([\d;]*)m$/)?.[1];
    if (c === undefined) { if (part) out.push(/^▄+$/.test(part) ? { text: " ".repeat(part.length), back: `linear-gradient(transparent 50%, ${s.color} 50%)` } : { text: part, ...s }); continue; }
    const rgb = c.match(/^([34])8;2;(\d+;\d+;\d+)$/);
    if (rgb) s = { ...s, [rgb[1] === "3" ? "color" : "back"]: `rgb(${rgb[2].replaceAll(";", " ")})` };
    else for (const n of c.split(";")) s = { ...s, ...({ 1: { bold: true }, 2: { dim: true }, 4: { under: true }, 22: { bold: false, dim: false }, 24: { under: false }, 39: { color: undefined }, 49: { back: undefined } } as Record<string, Partial<Span>>)[n] };
  }
  return out;
}

export default function Terminal({ g }: { g: Guide }) {
  const lines = atDepth(24, () => [...overview(g), ...next(g)]).map(spans), text = atDepth(0, () => brief(g));
  const run = "npx -y https://authready-five.vercel.app/cli.tgz", setup = "npm i -g https://authready-five.vercel.app/cli.tgz && authready agent --install";
  return (
    <section className="plan" aria-labelledby="cli">
      <h2 id="cli">Same guides, <em>in your terminal.</em></h2>
      <p className="lead">You get the timeline. Your coding agent gets plain text it can act on. Both can research a new app live, and nothing needs a key.</p>
      <div className="runs">
        <div className="val"><div><span className="soft">For you</span><br /><code>{run}</code></div><Copy text={run} /></div>
        <div className="val"><div><span className="soft">For your coding agent: install, then add the skill to your project</span><br /><code>{setup}</code></div><Copy text={setup} /></div>
      </div>
      <Screen lines={lines} text={text} />
    </section>
  );
}
