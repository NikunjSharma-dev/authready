"use client";
import { useEffect, useRef, useState } from "react";

type Line = { text: string; color?: string; back?: string; bold?: boolean; dim?: boolean; under?: boolean }[];

/** Two views of one guide. The first plays when it scrolls into view. */
export default function Screen({ lines, text }: { lines: Line[]; text: string }) {
  const [agent, setAgent] = useState(false);
  const [seen, setSeen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const o = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setSeen(true); o.disconnect(); } }, { threshold: 0.25 });
    o.observe(box.current!);
    return () => o.disconnect();
  }, []);
  const cmd = agent ? "authready guide gmail --brief | cat" : "authready guide gmail";
  return (
    <div className="term" ref={box}>
      <div className="term-top"><div className="picks" role="radiogroup" aria-label="Who is reading">{["What you see", "What an agent sees"].map((n, i) => <label key={n}><input className="sr-only" type="radio" name="reader" checked={agent === !!i} onChange={() => setAgent(!!i)} />{n}</label>)}</div></div>
      <pre key={`${agent}${seen}`} tabIndex={0} aria-label="Example output for Gmail" className={agent ? "text" : ""} style={seen ? undefined : { visibility: "hidden" }}>
        <span style={{ color: "#5b86ff" }}>$ </span><span className="cmd">{cmd}</span>{"\n"}
        {agent ? <span className="ln" style={{ "--n": 0 } as React.CSSProperties}>{`\n${text}`}</span>
          : lines.map((l, i) => <span className="ln" key={i} style={{ "--n": i } as React.CSSProperties}>{l.map((s, j) => <span key={j} style={{ color: s.color, background: s.back, fontWeight: s.bold ? 700 : undefined, opacity: s.dim ? 0.62 : undefined, textDecoration: s.under ? "underline" : undefined }}>{s.text}</span>)}</span>)}
      </pre>
    </div>
  );
}
