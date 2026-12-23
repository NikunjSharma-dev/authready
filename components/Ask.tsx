"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";

export default function Ask() {
  const [q, set] = useState("");
  const router = useRouter();
  return (
    <form className="ask field" onSubmit={(e) => { e.preventDefault(); if (q.trim()) router.push(`/generate?q=${encodeURIComponent(q.trim())}`); }}>
      <label htmlFor="q" className="sr-only">App name or website</label>
      <input id="q" value={q} onChange={(e) => set(e.target.value)} maxLength={120} placeholder="App name or website" autoComplete="off" required />
      <button className="btn">Get the guide</button>
    </form>
  );
}
