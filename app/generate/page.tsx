import type { Metadata } from "next";
import Ask from "@/components/Ask";
import { readyGuides } from "@/lib/store";
import Live from "./Live";

export const metadata: Metadata = { title: "Live research", robots: { index: false } };

export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { q, fresh } = await searchParams;
  const query = typeof q === "string" ? q.slice(0, 120) : "";
  return <main className="wrap" style={{ paddingBlock: "28px 60px" }}>{query ? <Live key={query} q={query} fresh={fresh === "1"} /> : <><h1 style={{ fontSize: 36, marginBottom: 24 }}>Which app?</h1><Ask ready={await readyGuides()} /></>}</main>;
}
