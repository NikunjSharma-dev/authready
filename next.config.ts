import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  outputFileTracingIncludes: { "/**": ["./data/guides/*.json"] },
  async rewrites() {
    return [{ source: "/g/:slug.md", destination: "/g/:slug/md" }, { source: "/g/:slug.json", destination: "/g/:slug/json" }];
  },
  async headers() {
    return [{ source: "/:path*", headers: [{ key: "X-Content-Type-Options", value: "nosniff" }, { key: "X-Frame-Options", value: "DENY" }, { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" }] }];
  },
};

export default nextConfig;
