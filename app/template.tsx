/** Remounts on each navigation, so pages fade in instead of snapping. */
export default function Template({ children }: { children: React.ReactNode }) {
  return <div className="page">{children}</div>;
}
