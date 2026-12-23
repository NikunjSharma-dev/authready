import type { NextConfig } from "next";

// Pages are static, so scripts cannot carry a nonce. The rest is locked to this site.
const CSP = `default-src 'self'; script-src 'self' 'unsafe-inline'${process.env.NODE_ENV === "development" ? " 'unsafe-eval'" : ""}; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self'; connect-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'`;

const nextConfig: NextConfig = {
  poweredByHeader: false,
  outputFileTracingIncludes: { "/**": ["./data/guides/*.json"] },
  async rewrites() {
    return [{ source: "/g/:slug.md", destination: "/g/:slug/md" }, { source: "/g/:slug.json", destination: "/g/:slug/json" }];
  },
  async headers() {
    return [{ source: "/:path*", headers: [{ key: "Content-Security-Policy", value: CSP }, { key: "X-Content-Type-Options", value: "nosniff" }, { key: "X-Frame-Options", value: "DENY" }, { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" }] }];
  },
};

export default nextConfig;
