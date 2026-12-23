import { card, size } from "@/lib/card";

export const alt = "AuthReady: how long until your OAuth app is approved?";
export { size };
export const contentType = "image/png";
export default function Image() {
  return card({ title: "How long until your OAuth app is approved?", sub: "The work, the wait, the blockers and your next step, with a source for each claim." });
}
