"use client";
import { useEffect, useRef } from "react";

const STEP = 34, SIZE = 26, WEEKS = 12;
const noise = (i: number) => ((i * 73 + 41) % 97) / 97;
const rgb = (hex: string) => [1, 3, 5].map((n) => parseInt(hex.slice(n, n + 2), 16)).join(" ");

/**
 * Homepage background. Each cell is a day and each column a week: a little work in cyan, then a long wait in amber.
 * Cells near the cursor light up and fade out slowly. A press sends a ripple across the days.
 */
export default function Days() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current!, sky = canvas.parentElement!, ctx = canvas.getContext("2d");
    if (!ctx) return;
    const still = matchMedia("(prefers-reduced-motion: reduce)");
    let w = 0, h = 0, cols = 0, rows = 0, heat = new Float32Array(0), colors = { work: "", wait: "", line: "" };
    let mouse: { x: number; y: number } | null = null, ripples: { x: number; y: number; at: number }[] = [];
    let frame = 0, timer = 0, visible = true;

    const draw = (now: number) => {
      ctx.clearRect(0, 0, w, h);
      const from = Math.max(cols - WEEKS, Math.floor(cols * 0.38)), top = 1;
      let busy = ripples.length > 0;
      for (let c = 0; c < cols; c++) for (let r = 0; r < rows; r++) {
        const i = c * rows + r, x = c * STEP + 4, y = r * STEP + 4, cx = x + SIZE / 2, cy = y + SIZE / 2;
        let push = 0;
        if (mouse) push = Math.max(0, 1 - Math.hypot(cx - mouse.x, cy - mouse.y) / 135);
        for (const p of ripples) push = Math.max(push, (1 - Math.min(1, Math.abs(Math.hypot(cx - p.x, cy - p.y) - (now - p.at) * 0.55) / 46)) * (1 - (now - p.at) / 1500));
        heat[i] = Math.max(push * push, heat[i] * 0.955);
        if (heat[i] < 0.004) heat[i] = 0; else busy = true;
        const day = (c - from) * 7 + (r - top), inside = c >= from && r >= top && r < top + 7;
        const kind = inside && day < 19 ? "work" : inside && day < 96 ? "wait" : "";
        const edge = Math.min(1, Math.max(0, (cx / w - 0.36) / 0.34)), low = 1 - Math.min(1, Math.max(0, (cy / h - 0.45) / 0.5));
        const breath = still.matches ? 0.75 : 0.75 + 0.25 * Math.sin(now / 1100 - c * 0.5 - r * 0.3);
        const grow = heat[i] * 3;
        ctx.beginPath();
        ctx.roundRect(x - grow, y - grow, SIZE + grow * 2, SIZE + grow * 2, 6 + grow * 0.5);
        if (kind) { ctx.fillStyle = `rgb(${colors[kind]} / ${((0.07 + noise(day) * 0.3) * breath * edge + heat[i] * 0.5).toFixed(3)})`; ctx.fill(); }
        else if (heat[i]) { ctx.fillStyle = `rgb(${colors.work} / ${(heat[i] * 0.2).toFixed(3)})`; ctx.fill(); }
        ctx.strokeStyle = `rgb(${colors[kind || "line"]} / ${((kind ? 0.1 : 0.09) * edge * low + heat[i] * 0.55).toFixed(3)})`;
        ctx.stroke();
      }
      return busy;
    };
    const loop = (now: number) => {
      frame = 0;
      ripples = ripples.filter((p) => now - p.at < 1500);
      const busy = draw(now) || !!mouse;
      if (!visible || still.matches) return;
      // Full speed only while something reacts. The slow breathing needs about 14 frames a second.
      if (busy) frame = requestAnimationFrame(loop);
      else timer = window.setTimeout(() => { frame = requestAnimationFrame(loop); }, 70);
    };
    const wake = () => { clearTimeout(timer); if (!frame) frame = requestAnimationFrame(loop); };
    const read = () => {
      const s = getComputedStyle(document.documentElement), v = (n: string) => rgb(s.getPropertyValue(n).trim());
      colors = { work: v("--teal"), wait: v("--amber"), line: v("--line-2") };
      wake();
    };
    const size = () => {
      const d = Math.min(2, devicePixelRatio || 1);
      w = sky.clientWidth; h = sky.clientHeight;
      canvas.width = w * d; canvas.height = h * d;
      ctx.setTransform(d, 0, 0, d, 0, 0);
      cols = Math.ceil(w / STEP); rows = Math.ceil(h / STEP); heat = new Float32Array(cols * rows);
      wake();
    };
    const spot = (e: PointerEvent) => { const b = canvas.getBoundingClientRect(), x = e.clientX - b.left, y = e.clientY - b.top; return y >= 0 && y <= h ? { x, y } : null; };
    const move = (e: PointerEvent) => { if (e.pointerType !== "mouse" || still.matches) return; const was = mouse; mouse = spot(e); if (mouse || was) wake(); };
    const down = (e: PointerEvent) => { const p = spot(e); if (!p || still.matches) return; ripples = [...ripples.slice(-3), { ...p, at: performance.now() }]; wake(); };
    const out = () => { mouse = null; };

    const resize = new ResizeObserver(size), theme = new MutationObserver(read);
    const seen = new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible) wake(); });
    resize.observe(sky); seen.observe(sky);
    theme.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
    read();
    window.addEventListener("pointermove", move, { passive: true });
    window.addEventListener("pointerdown", down, { passive: true });
    document.documentElement.addEventListener("pointerleave", out);
    still.addEventListener("change", wake);
    return () => {
      cancelAnimationFrame(frame); clearTimeout(timer); resize.disconnect(); theme.disconnect(); seen.disconnect();
      window.removeEventListener("pointermove", move); window.removeEventListener("pointerdown", down);
      document.documentElement.removeEventListener("pointerleave", out); still.removeEventListener("change", wake);
    };
  }, []);
  return <div className="sky" aria-hidden><canvas ref={ref} /></div>;
}
