"use client";
import { useEffect } from "react";

const LIT = ".chart, .verdict, .card, .prepare, .pane, .start .wrap > div, .answer, .ice";

/** Tells the surfaces under the cursor where it is, so CSS can light them. Touch and reduced motion get none of this. */
export default function Cursor() {
  useEffect(() => {
    if (!matchMedia("(hover: hover) and (prefers-reduced-motion: no-preference)").matches) return;
    let frame = 0, last: PointerEvent;
    const paint = () => {
      frame = 0;
      for (let el = (last.target as Element | null)?.closest?.<HTMLElement>(LIT); el; el = el.parentElement?.closest<HTMLElement>(LIT)) {
        const b = el.getBoundingClientRect();
        el.style.setProperty("--x", `${last.clientX - b.left}px`);
        el.style.setProperty("--y", `${last.clientY - b.top}px`);
      }
    };
    const move = (e: PointerEvent) => { last = e; frame ||= requestAnimationFrame(paint); };
    window.addEventListener("pointermove", move, { passive: true });
    return () => { window.removeEventListener("pointermove", move); cancelAnimationFrame(frame); };
  }, []);
  return null;
}
