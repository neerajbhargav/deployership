// Fixture cards for the Slice 0 test page. Every number comes from a file in this repo, named in its receipt:
// research/data/series1-candidates.json (Homebrew analytics + GitHub API, generated 2026-10-31 UTC),
// docs/DATA-SOURCES.md (illustrative rebuild cost, checked 2026-10-30), docs/BUILD-PLAN.md and CLAUDE.md (Unshipped counts).
import type { CardData } from "@/components/Card";

const n = (x: number) => x.toLocaleString("en-US");
const BREW_365 = "formulae.brew.sh/api/analytics/cask-install/365d.json";
const FETCHED = "2026-10-31";
const claim = (slug: string) =>
  `https://github.com/neerajbhargav/deployership/issues/new?title=${encodeURIComponent(`Claim or remove: ${slug}`)}`;

export const handy: CardData = {
  slug: "handy",
  name: "Handy",
  maker: "CJ Pais",
  line: "Speech to text application",
  figure: {
    amount: "$1.69M",
    currency: true,
    label: "Rebuild cost, estimate",
    note: "Range $1.27M to $2.11M",
  },
  stats: [
    { value: n(16082), label: "Homebrew installs, 12 months" },
    { value: n(66), label: "Releases" },
    { value: n(6192813), label: "Downloads" },
    { value: "MIT", label: "License" },
  ],
  stamp: "On GitHub since 2025",
  fetched: FETCHED,
  method: "Basic COCOMO (organic) on about 51.4K code lines, plus or minus 25%. An illustrative count, not scc; the CI run replaces it.",
  receipts: [
    { what: "Rebuild cost, estimate", value: "$1.69M", source: "docs/DATA-SOURCES.md", field: "illustrative run", fetched: "2026-10-30" },
    { what: "Homebrew installs, 12 months", value: n(16082), source: BREW_365, field: "handy", fetched: FETCHED },
    { what: "Releases", value: n(66), source: "api.github.com/repos/cjpais/Handy/releases", field: "count", fetched: FETCHED },
    { what: "Downloads", value: n(6192813), source: "api.github.com/repos/cjpais/Handy/releases", field: "sum of assets[].download_count", fetched: FETCHED },
    { what: "License", value: "MIT", source: "api.github.com/repos/cjpais/Handy", field: "license.spdx_id", fetched: FETCHED },
    { what: "On GitHub since", value: "2025", source: "api.github.com/repos/cjpais/Handy", field: "created_at 2025-02-13", fetched: FETCHED },
  ],
  claimUrl: claim("handy"),
};

// No dollar figure on record for Stats yet (no paid-alternative price, no rebuild run), so the band prints installs.
export const stats: CardData = {
  slug: "stats",
  name: "Stats",
  maker: "Serhiy Mytrovtsiy",
  line: "System monitor for the menu bar",
  figure: { amount: n(145470), currency: false, label: "Homebrew installs, 12 months" },
  stats: [
    { value: n(12422531), label: "Downloads, latest 100 releases" },
    { value: n(42971), label: "GitHub stars" },
    { value: "2026-10-25", label: "Latest release" },
    { value: "MIT", label: "License" },
  ],
  stamp: "On GitHub since 2019",
  fetched: FETCHED,
  receipts: [
    { what: "Homebrew installs, 12 months", value: n(145470), source: BREW_365, field: "stats", fetched: FETCHED },
    { what: "Downloads, latest 100 releases", value: n(12422531), source: "api.github.com/repos/exelban/stats/releases", field: "sum of assets[].download_count", fetched: FETCHED },
    { what: "GitHub stars", value: n(42971), source: "api.github.com/repos/exelban/stats", field: "stargazers_count", fetched: FETCHED },
    { what: "Latest release", value: "2026-10-25", source: "api.github.com/repos/exelban/stats/releases", field: "published_at", fetched: FETCHED },
    { what: "License", value: "MIT", source: "api.github.com/repos/exelban/stats", field: "license.spdx_id", fetched: FETCHED },
    { what: "On GitHub since", value: "2019", source: "api.github.com/repos/exelban/stats", field: "created_at 2019-05-29", fetched: FETCHED },
  ],
  claimUrl: claim("stats"),
};

// Ideas get no dollar figure. 34 ideas, 24 got code (repo 9 + built 8 + building 2 + live 5), 5 live.
export const unshipped: CardData = {
  slug: "unshipped",
  name: "Unshipped",
  line: "Ideas from your AI chats",
  figure: { amount: "34", currency: false, label: "Ideas, 24 got code, 5 live" },
  stats: [],
  pipeline: [
    { label: "Chat only", count: 10 },
    { label: "Repo", count: 9 },
    { label: "Built", count: 8 },
    { label: "Building", count: 2 },
    { label: "Live", count: 5 },
  ],
  stamp: "Unminted",
  fetched: FETCHED,
  receipts: [
    { what: "Ideas", value: "34", source: "docs/BUILD-PLAN.md", field: "Slice 1 done criteria", fetched: FETCHED },
    { what: "Got code", value: "24", source: "CLAUDE.md", field: "repo 9 + built 8 + deployed 5 + building 2", fetched: FETCHED },
    { what: "Live", value: "5", source: "docs/BUILD-PLAN.md", field: "Slice 1 done criteria", fetched: FETCHED },
  ],
};
