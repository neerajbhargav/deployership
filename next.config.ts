import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  devIndicators: false,
  // Pretty URLs for the plain-text proof page and the README badge.
  async rewrites() {
    return [
      { source: "/p/:slug.md", destination: "/p/:slug/md" },
      { source: "/badge/:slug.svg", destination: "/badge/:slug" },
    ];
  },
  // No other site may frame a page, except the card embed. For the same header, the later rule wins.
  async headers() {
    return [
      { source: "/:path*", headers: [{ key: "Content-Security-Policy", value: "frame-ancestors 'none'" }] },
      { source: "/embed/:slug", headers: [{ key: "Content-Security-Policy", value: "frame-ancestors *" }] },
    ];
  },
  // When an AI agent runs `next dev`, Next writes AGENTS.md and CLAUDE.md into the repo root. Dev only.
  agentRules: false,
};

export default nextConfig;
