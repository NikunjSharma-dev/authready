import type { Metadata, Viewport } from "next";
import { Geist, JetBrains_Mono } from "next/font/google";
import Link from "next/link";
import Cursor from "@/components/Cursor";
import ThemeButton from "@/components/Theme";
import { SITE } from "@/lib/site";
import "./globals.css";

const sans = Geist({ variable: "--font-b", subsets: ["latin"] });
const mono = JetBrains_Mono({ variable: "--font-m", subsets: ["latin"] });

/** Runs before the first paint, so a saved light theme never flashes dark. Dark is the default. */
const THEME_SCRIPT = `try{var t=localStorage.getItem("theme");if(t==="light")document.documentElement.dataset.theme="light"}catch(e){}`;

export const metadata: Metadata = {
  metadataBase: new URL(SITE),
  title: { default: "AuthReady", template: "%s | AuthReady" },
  description: "Find out how hard it is to get your OAuth app approved, how long it takes, and what to do next.",
  openGraph: { siteName: "AuthReady", type: "website" },
  twitter: { card: "summary_large_image" },
};
export const viewport: Viewport = { themeColor: "#0f0f0f" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${sans.variable} ${mono.variable}`} data-theme="dark" suppressHydrationWarning>
      <head><script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} /></head>
      <body>
        <a className="skip" href="#main">Skip to content</a>
        <nav className="top" aria-label="Main"><div className="wrap">
          <Link href="/" className="brand"><i aria-hidden />AuthReady</Link>
          <Link className="link" href="/#guides">Guides</Link>
          <Link className="link" href="/how-it-works">How it works</Link>
          <a className="link wide-only" href="https://github.com/NikunjSharma-dev/authready" target="_blank" rel="noreferrer">Source</a>
          <ThemeButton />
        </div></nav>
        <Cursor />
        <div id="main" tabIndex={-1}>{children}</div>
        <footer className="foot"><div className="wrap">AuthReady shows its source for each claim and says when it has none. Check anything marked unverified with the provider. This is an independent project, not made or endorsed by Composio.</div></footer>
      </body>
    </html>
  );
}
