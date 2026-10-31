import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  devIndicators: false,
  // When an AI agent runs `next dev`, Next writes AGENTS.md and CLAUDE.md into the repo root. Dev only.
  agentRules: false,
};

export default nextConfig;
