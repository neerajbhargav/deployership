// Turns fetched evidence (data/cards/<slug>.json, written by scripts/refresh.py) into a card and its receipts.
import type { CardData, Receipt } from "@/components/Card";
import { tierOf, type EarnedTier } from "./evidence.ts"; // relative, so node --test can load it
import type { Price } from "./mac.ts";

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
    // Optional sources (scripts/refresh.py): present only when found.
    app_store?: Fact<{ version: string | null; date: string | null; price: number | null; store_url: string | null }>;
    sparkle?: Fact<{ version: string | null; date: string | null }>;
    shipped_json?: Fact<{ name?: string; homepage?: string; x?: string; shipped?: string; sponsor?: string }>;
  };
  /** The cheapest priced paid alternative on file (data/prices.json, keyed by cask token), attached by lib/cards.server.ts. */
  replacement?: Price;
};

/** Estimated replacement spend (DECISIONS.md #31): Homebrew installs in 12 months × the year-one list price of the cheapest
 *  priced paid alternative. Only for open-source apps with install data and a price on file; otherwise null. Whole cents. */
export function replacementSpend(e: CardEvidence): { cents: number; installs: number; price: Price } | null {
  const installs = e.facts.installs_365d.value;
  const price = e.replacement;
  if (installs === null || installs <= 0 || !price || !OSI.test(e.facts.license.value ?? "")) return null;
  if (!Number.isFinite(price.year_one_usd) || price.year_one_usd <= 0 || !price.price_url || !price.fetched_at) return null;
  return { cents: installs * Math.round(price.year_one_usd * 100), installs, price };
}

const n = (x: number) => x.toLocaleString("en-US");
const day = (iso: string) => iso.slice(0, 10);
export const OSI = /^(MIT|Apache-2\.0|GPL-[23]\.0(-only|-or-later)?|LGPL-[23](\.[01])?(-only|-or-later)?|AGPL-3\.0(-only|-or-later)?|BSD-[23]-Clause|MPL-2\.0|ISC|Unlicense|0BSD|Zlib|EPL-2\.0|CC0-1\.0)$/;

export const claimUrl = (slug: string) =>
  `https://github.com/neerajbhargav/deployership/issues/new?title=${encodeURIComponent(`Claim or remove: ${slug}`)}`;

/** The card, its earned tier (null: not verified) and what each step verified. */
export function proofCard(e: CardEvidence, today: string): { data: CardData; tier: EarnedTier | null; reasons: string[] } {
  const f = e.facts;
  // "The homepage responds": 401, 403 and 429 are bot protection answering, so the site is up. 404, 410, 5xx or no
  // answer is not live. Treating 403 as dead flipped cards day to day (ActivityWatch, spot check 2026-11-01).
  const status = f.homepage_status.value;
  const answered = status !== null && (status < 400 || status === 401 || status === 403 || status === 429);
  const live = answered && !f.cask_deprecated.value && !f.archived.value;
  // A release is a release wherever it was published: GitHub, the Mac App Store or a Sparkle feed.
  const latest = [f.latest_release.value, f.app_store?.value.date, f.sparkle?.value.date].filter((d): d is string => !!d).sort().at(-1) ?? null;
  const { tier, reasons } = tierOf(
    {
      homepageLive: live,
      checkedOn: day(f.homepage_status.fetched_at),
      latestRelease: latest,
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
  const spend = replacementSpend(e);
  const usd = (cents: number) => `$${n(Math.round(cents / 100))}`;
  const usdExact = (usd: number) => `$${usd.toLocaleString("en-US", { minimumFractionDigits: usd % 1 ? 2 : 0, maximumFractionDigits: 2 })}`;
  const lead = spend
    ? { amount: usd(spend.cents), currency: true, label: "Est. replacement spend, year one", note: `${n(spend.installs)} installs × ${spend.price.alternative}, ${usdExact(spend.price.year_one_usd)}` }
    : installs !== null
      ? { amount: n(installs), currency: false, label: "Homebrew installs, 12 months" }
      : { amount: n(f.release_downloads.value), currency: false, label: "Release downloads" };
  // first_release is only set when every release was read; otherwise the release count is a floor.
  const releases = `${n(f.releases.value)}${f.first_release.value ? "" : "+"}`;
  const stats = [
    ...(spend ? [{ value: n(spend.installs), label: "Homebrew installs, 12 months" }] : []),
    ...(installs !== null ? [{ value: n(f.release_downloads.value), label: "Release downloads" }] : []),
    ...(spend ? [] : [{ value: releases, label: "Releases" }]),
    ...(f.latest_release.value ? [{ value: f.latest_release.value, label: "Latest release" }] : []),
    ...(f.license.value ? [{ value: f.license.value, label: "License" }] : []),
  ].slice(0, 4);

  const since = f.first_release.value ? `Deploying since ${f.first_release.value.slice(0, 4)}` : `On GitHub since ${f.created_at.value.slice(0, 4)}`;
  const priceReceipts: Receipt[] = spend
    ? [
        {
          what: `Price: ${spend.price.alternative}`,
          value: usdExact(spend.price.year_one_usd),
          source: spend.price.price_url.replace(/^https?:\/\//, ""),
          url: spend.price.price_url,
          field: `${spend.price.basis.replace(/[.;,\s]+$/, "")}; regular list price, before tax; × ${n(spend.installs)} Homebrew installs = ${usd(spend.cents)} estimated replacement spend`,
          fetched: day(spend.price.fetched_at),
        },
        ...(spend.price.listing_url
          ? [
              {
                what: "Listed as a paid alternative",
                value: spend.price.alternative,
                source: spend.price.listing_url.replace(/^https?:\/\//, ""),
                url: spend.price.listing_url,
                field: "paid Mac alternatives; the cheapest one with a price and no free plan",
                fetched: day(spend.price.listing_read_at ?? spend.price.fetched_at),
              },
            ]
          : []),
      ]
    : [];
  const receipts: Receipt[] = [
    ...priceReceipts,
    ...(installs !== null ? [receipt("Homebrew installs, 12 months", n(installs), f.installs_365d)] : []),
    receipt("Release downloads", n(f.release_downloads.value), f.release_downloads),
    receipt("Releases", releases, f.releases),
    ...(f.latest_release.value ? [receipt("Latest release", f.latest_release.value, f.latest_release)] : []),
    ...(f.license.value ? [receipt("License", f.license.value, f.license)] : []),
    f.first_release.value ? receipt("Deploying since", f.first_release.value, f.first_release) : receipt("On GitHub since", f.created_at.value, f.created_at),
    receipt("Homepage", status === null ? "no answer" : status >= 400 && answered ? `HTTP ${status} (bot protection; the site answered)` : `HTTP ${status}`, f.homepage_status),
    ...(f.app_store ? [receipt("Mac App Store", [f.app_store.value.version, f.app_store.value.date].filter(Boolean).join(", "), f.app_store)] : []),
    ...(f.sparkle ? [receipt("Sparkle update feed", [f.sparkle.value.version, f.sparkle.value.date].filter(Boolean).join(", "), f.sparkle)] : []),
    ...(f.shipped_json?.value.shipped ? [receipt("Shipped, says the builder", f.shipped_json.value.shipped, f.shipped_json)] : []),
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
      method: spend
        ? `Estimated replacement spend: ${n(spend.installs)} Homebrew installs in 12 months, times the year-one list price of ${spend.price.alternative}, the cheapest priced paid alternative listed for this app. An estimate, not an appraisal: install events are not unique users or continued use, and people might never have bought the alternative.`
        : "No dollar figure yet: it needs a listed paid alternative's price or a rebuild-cost run.",
      receipts,
      claimUrl: claimUrl(e.slug),
    },
  };
}
