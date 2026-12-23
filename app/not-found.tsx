import Ask from "@/components/Ask";
import { readyGuides } from "@/lib/store";

export default async function NotFound() {
  return <main className="wrap" style={{ paddingBlock: "48px 80px" }}><h1 style={{ fontSize: 40 }}>We don&apos;t have that guide</h1><p style={{ margin: "14px 0 24px" }}>Type the app&apos;s name and the agent will research it.</p><Ask ready={await readyGuides()} /></main>;
}
