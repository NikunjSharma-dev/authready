import type { Metadata, Viewport } from "next";
import { Inter, Space_Grotesk } from "next/font/google";
import Link from "next/link";
import "./globals.css";

const display = Space_Grotesk({ variable: "--font-d", subsets: ["latin"], weight: ["500", "600"] });
const body = Inter({ variable: "--font-b", subsets: ["latin"] });

export const metadata: Metadata = {
  metadataBase: new URL(process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "http://localhost:3000"),
  title: { default: "AuthReady", template: "%s | AuthReady" },
  description: "Find out how hard it is to get your OAuth app approved, how long it takes, and what to do next.",
};
export const viewport: Viewport = { themeColor: "#dff1f7" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${display.variable} ${body.variable}`}>
      <body>
        <nav className="wrap top" aria-label="Main">
          <Link href="/" className="brand">AuthReady</Link>
          <Link href="/#guides">Guides</Link>
          <Link href="/how-it-works">How it works</Link>
        </nav>
        {children}
      </body>
    </html>
  );
}
