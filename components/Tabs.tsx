"use client";
import { useEffect, useRef, useState } from "react";

/** Section links that follow the reader down a long guide. */
export default function Tabs({ items }: { items: [string, string][] }) {
  const [at, setAt] = useState(items[0][0]);
  const bar = useRef<HTMLDivElement>(null);
  const ids = items.map((i) => i[0]).join();
  useEffect(() => {
    const find = () => {
      const seen = ids.split(",").filter((id) => (document.getElementById(id)?.getBoundingClientRect().top ?? Infinity) < 180);
      const end = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4;
      setAt(end ? ids.split(",").at(-1)! : seen.at(-1) || ids.split(",")[0]);
    };
    find();
    window.addEventListener("scroll", find, { passive: true });
    return () => window.removeEventListener("scroll", find);
  }, [ids]);
  useEffect(() => {
    const el = bar.current?.querySelector<HTMLElement>("[aria-current]");
    if (el && bar.current) bar.current.scrollTo({ left: el.offsetLeft - 60, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  }, [at]);
  return <nav className="tabs" aria-label="In this guide"><div className="wrap" ref={bar}>{items.map(([id, name]) => <a key={id} href={`#${id}`} aria-current={at === id ? "true" : undefined}>{name}</a>)}</div></nav>;
}
