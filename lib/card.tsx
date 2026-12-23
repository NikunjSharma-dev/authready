import { ImageResponse } from "next/og";

export const size = { width: 1200, height: 630 };
const INK = "#fff", SOFT = "#a3a3a3", BLUE = "#5b9dff", AMBER = "#ffb52e";

/** The picture people see when a link is shared. Blue is work and amber is waiting, as on the site. */
export function card(o: { title: string; sub: string; work?: string; wait?: string; waits?: boolean }) {
  return new ImageResponse(
    <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", background: "#0f0f0f", color: INK, padding: "60px 68px", backgroundImage: "radial-gradient(circle at 88% 12%, rgba(20,32,255,.45), rgba(15,15,15,0) 52%)" }}>
      <div style={{ display: "flex", alignItems: "center", fontSize: 32 }}>
        <div style={{ display: "flex", width: 26, height: 26, marginRight: 16 }}><div style={{ width: 8, background: BLUE }} /><div style={{ width: 2 }} /><div style={{ width: 16, background: AMBER }} /></div>AuthReady
      </div>
      <div style={{ display: "flex", flexDirection: "column" }}>
        <div style={{ display: "flex", fontSize: o.title.length > 28 ? 66 : 84, letterSpacing: "-0.03em", lineHeight: 1.08 }}>{o.title}</div>
        <div style={{ display: "flex", fontSize: 31, color: SOFT, marginTop: 22, lineHeight: 1.35 }}>{o.sub}</div>
      </div>
      {o.work ? (
        <div style={{ display: "flex", height: 128 }}>
          <div style={{ display: "flex", flexDirection: "column", justifyContent: "center", width: 330, background: "#0007cd", padding: "0 28px" }}><div style={{ display: "flex", fontSize: 22, color: "#b9ccff" }}>YOUR WORK</div><div style={{ display: "flex", fontSize: 38, marginTop: 6 }}>{o.work}</div></div>
          <div style={{ display: "flex", flexDirection: "column", justifyContent: "center", flexGrow: 1, marginLeft: 6, padding: "0 28px", ...(o.waits ? { background: AMBER, color: "#2b1900" } : { border: "2px solid #575757" }) }}><div style={{ display: "flex", fontSize: 22 }}>WAITING FOR APPROVAL</div><div style={{ display: "flex", fontSize: 38, marginTop: 6 }}>{o.wait}</div></div>
        </div>
      ) : (
        <div style={{ display: "flex", height: 34 }}><div style={{ width: 150, background: "#0007cd" }} /><div style={{ flexGrow: 1, marginLeft: 6, background: AMBER }} /></div>
      )}
    </div>, size);
}
