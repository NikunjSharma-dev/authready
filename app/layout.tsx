import type { Metadata, Viewport } from "next";
import { Schibsted_Grotesk } from "next/font/google";
import Link from "next/link";
import Cursor from "@/components/Cursor";
import ThemeButton from "@/components/Theme";
import "./globals.css";

const font = Schibsted_Grotesk({ variable: "--font-b", subsets: ["latin"] });

/** Runs before the first paint, so a saved light theme never flashes dark. Dark is the default. */
const THEME_SCRIPT = `try{var t=localStorage.getItem("theme");if(t==="light")document.documentElement.dataset.theme="light"}catch(e){}`;

export const metadata: Metadata = {
  metadataBase: new URL(process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "http://localhost:3000"),
  title: { default: "AuthReady", template: "%s | AuthReady" },
  description: "Find out how hard it is to get your OAuth app approved, how long it takes, and what to do next.",
};
export const viewport: Viewport = { themeColor: "#060d12" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={font.variable} data-theme="dark" suppressHydrationWarning>
      <head><script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} /></head>
      <body>
        <nav className="top" aria-label="Main"><div className="wrap">
          <Link href="/" className="brand">AuthReady</Link>
          <Link className="link" href="/#guides">Guides</Link>
          <Link className="link" href="/how-it-works">How it works</Link>
          <ThemeButton />
        </div></nav>
        <Cursor />
        {children}
        <footer className="foot"><div className="wrap">AuthReady shows its source for each claim and says when it has none. Check anything marked unverified with the provider.</div></footer>
      </body>
    </html>
  );
}
