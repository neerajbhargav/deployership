// Turns fetched evidence (data/cards/<slug>.json, written by scripts/refresh.py) into a card and its receipts.
import type { CardData, Receipt } from "@/components/Card";
import { tierOf, type EarnedTier } from "./evidence.ts"; // relative, so node --test can load it

export type Fact<T> = { value: T; source_url: string; field: string; fetched_at: string; note?: string };

export type CardEvidence = {
  slug: string;
  name: string;
  desc: string | null;
  homepage: string;
  repo: string;
  maker: { login: string; name: string | null; x: string | null; type: string | null };
  fetched_at: string;
  facts: {
    installs_365d: Fact<number | null>;
    installs_90d: Fact<number | null>;
    installs_30d: Fact<number | null>;
    cask_deprecated: Fact<boolean>;
    stars: Fact<number | null>;
    license: Fact<string | null>;
    created_at: Fact<string>;
    pushed_at: Fact<string>;
    archived: Fact<boolean>;
    releases: Fact<number>;
    release_downloads: Fact<number>;
    latest_release: Fact<string | null>;
    oldest_release_seen: Fact<string | null>;
    first_release: Fact<string | null>;
    release_months_12: Fact<number>;
    homepage_status: Fact<number | null>;
  };
};

const n = (x: number) => x.toLocaleString("en-US");
const day = (iso: string) => iso.slice(0, 10);
const OSI = /^(MIT|Apache-2\.0|GPL-[23]\.0(-only|-or-later)?|LGPL-[23](\.[01])?(-only|-or-later)?|AGPL-3\.0(-only|-or-later)?|BSD-[23]-Clause|MPL-2\.0|ISC|Unlicense|0BSD|Zlib|EPL-2\.0|CC0-1\.0)$/;

export const claimUrl = (slug: string) =>
  `https://github.com/neerajbhargav/deployership/issues/new?title=${encodeURIComponent(`Claim or remove: ${slug}`)}`;

/** The card, its earned tier (null: not verified) and what each step verified. */
export function proofCard(e: CardEvidence, today: string): { data: CardData; tier: EarnedTier | null; reasons: string[] } {
  const f = e.facts;
  const live = f.homepage_status.value !== null && f.homepage_status.value < 400 && !f.cask_deprecated.value && !f.archived.value;
  const { tier, reasons } = tierOf(
    {
      homepageLive: live,
      checkedOn: day(f.homepage_status.fetched_at),
      latestRelease: f.latest_release.value,
      oldestReleaseSeen: f.oldest_release_seen.value,
      releaseMonths12: f.release_months_12.value,
      installs365: f.installs_365d.value,
      releaseDownloads: f.release_downloads.value,
      osiLicense: OSI.test(f.license.value ?? ""),
    },
    today,
  );

  const receipt = (what: string, value: string, fact: Fact<unknown>): Receipt => ({
    what,
    value,
    source: fact.source_url.replace(/^https?:\/\//, ""),
    url: fact.source_url,
    field: fact.note ? `${fact.field}; ${fact.note}` : fact.field,
    fetched: day(fact.fetched_at),
  });

  const installs = f.installs_365d.value;
  const lead = installs !== null
    ? { amount: n(installs), currency: false, label: "Homebrew installs, 12 months" }
    : { amount: n(f.release_downloads.value), currency: false, label: "Release downloads" };
  // first_release is only set when every release was read; otherwise the release count is a floor.
  const releases = `${n(f.releases.value)}${f.first_release.value ? "" : "+"}`;
  const stats = [
    ...(installs !== null ? [{ value: n(f.release_downloads.value), label: "Release downloads" }] : []),
    { value: releases, label: "Releases" },
    ...(f.latest_release.value ? [{ value: f.latest_release.value, label: "Latest release" }] : []),
    ...(f.license.value ? [{ value: f.license.value, label: "License" }] : []),
  ].slice(0, 4);

  const since = f.first_release.value ? `Deploying since ${f.first_release.value.slice(0, 4)}` : `On GitHub since ${f.created_at.value.slice(0, 4)}`;
  const receipts: Receipt[] = [
    ...(installs !== null ? [receipt("Homebrew installs, 12 months", n(installs), f.installs_365d)] : []),
    receipt("Release downloads", n(f.release_downloads.value), f.release_downloads),
    receipt("Releases", releases, f.releases),
    ...(f.latest_release.value ? [receipt("Latest release", f.latest_release.value, f.latest_release)] : []),
    ...(f.license.value ? [receipt("License", f.license.value, f.license)] : []),
    f.first_release.value ? receipt("Deploying since", f.first_release.value, f.first_release) : receipt("On GitHub since", f.created_at.value, f.created_at),
    receipt("Homepage", f.homepage_status.value === null ? "no answer" : `HTTP ${f.homepage_status.value}`, f.homepage_status),
  ];

  return {
    tier,
    reasons,
    data: {
      slug: e.slug,
      name: e.name,
      maker: e.maker.name ?? e.maker.login,
      line: e.desc ?? "",
      figure: lead,
      stats,
      stamp: since,
      fetched: day(e.fetched_at),
      ...(tier ? {} : { provenance: "Not verified" }),
      method: "No dollar figure yet: it needs a listed paid alternative's price or a rebuild-cost run.",
      receipts,
      claimUrl: claimUrl(e.slug),
    },
  };
}
