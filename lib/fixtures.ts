// Fixture cards for the Slice 0 test page. Every number comes from a file in this repo, named in its receipt:
// research/data/series1-candidates.json (Homebrew analytics + GitHub API, generated 2026-10-31 UTC),
// docs/DATA-SOURCES.md (illustrative rebuild cost, checked 2026-10-30), docs/BUILD-PLAN.md and CLAUDE.md (Unshipped counts).
import type { CardData } from "@/components/Card";
import { summaryFromCounts, unshippedCard } from "@/lib/unshipped";

const n = (x: number) => x.toLocaleString("en-US");
const BREW_365 = "formulae.brew.sh/api/analytics/cask-install/365d.json";
const FETCHED = "2026-10-31";
// reference/downloads.py: installers plus the file type the Homebrew cask installs. Updaters can fetch the same files.
const INSTALLERS_ONLY = "installers only; may include auto-updates; not unique users";
const claim = (slug: string) =>
  `https://github.com/neerajbhargav/deployership/issues/new?title=${encodeURIComponent(`Claim or remove: ${slug}`)}`;

export const handy: CardData = {
  slug: "handy",
  name: "Handy",
  maker: "CJ Pais",
  line: "Speech to text application",
  // Illustrative only (docs/RULES-AND-RISKS.md): never in an OG image, share link or posted screenshot.
  // DECISIONS.md #18, #31: Handy leads with estimated replacement spend once its price lookup lands.
  figure: {
    amount: "$1.69M",
    currency: true,
    label: "Rebuild cost, estimate",
  },
  stats: [
    { value: n(16423), label: "Homebrew installs, 12 months" },
    { value: n(66), label: "Releases" },
    { value: n(1523624), label: "Release downloads" },
    { value: "MIT", label: "License" },
  ],
  stamp: "On GitHub since 2025",
  fetched: FETCHED,
  method: "Basic COCOMO (organic) on about 51.4K code lines. An illustrative count, not scc and not calibrated; the CI run replaces it.",
  receipts: [
    { what: "Rebuild cost, estimate", value: "$1.69M", source: "docs/DATA-SOURCES.md", field: "illustrative run", fetched: "2026-10-30" },
    { what: "Homebrew installs, 12 months", value: n(16423), source: BREW_365, field: "handy", fetched: FETCHED },
    { what: "Releases", value: n(66), source: "api.github.com/repos/cjpais/Handy/releases", field: "count", fetched: FETCHED },
    { what: "Release downloads", value: n(1523624), source: "api.github.com/repos/cjpais/Handy/releases", field: INSTALLERS_ONLY, fetched: FETCHED },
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
  figure: { amount: n(145686), currency: false, label: "Homebrew installs, 12 months" },
  stats: [
    { value: n(12441893), label: "Release downloads, latest 100 releases" },
    { value: "2026-10-25", label: "Latest release" },
    { value: "MIT", label: "License" },
  ],
  stamp: "On GitHub since 2019",
  fetched: FETCHED,
  receipts: [
    { what: "Homebrew installs, 12 months", value: n(145686), source: BREW_365, field: "stats", fetched: FETCHED },
    { what: "Release downloads, latest 100 releases", value: n(12441893), source: "api.github.com/repos/exelban/stats/releases", field: INSTALLERS_ONLY, fetched: FETCHED },
    { what: "Latest release", value: "2026-10-25", source: "api.github.com/repos/exelban/stats/releases", field: "published_at", fetched: FETCHED },
    { what: "License", value: "MIT", source: "api.github.com/repos/exelban/stats", field: "license.spdx_id", fetched: FETCHED },
    { what: "On GitHub since", value: "2019", source: "api.github.com/repos/exelban/stats", field: "created_at 2019-05-29", fetched: FETCHED },
  ],
  claimUrl: claim("stats"),
};

// Ideas get no dollar figure. 34 ideas, 24 got code (repo 9 + built 8 + building 2 + live 5), 5 live.
// No cause-of-death or chat counts are on file, so only the builder type (computed from the counts) shows.
export const unshipped: CardData = unshippedCard(summaryFromCounts({ chat: 10, repo: 9, built: 8, building: 2, live: 5 }, 24), {
  hideTitles: false,
  source: "docs/BUILD-PLAN.md, CLAUDE.md",
  date: FETCHED,
});
