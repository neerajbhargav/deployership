import { test } from "node:test";
import assert from "node:assert/strict";
import { proofCard, type CardEvidence } from "../lib/proof.ts";

const at = "2026-11-01T00:28:55Z";
const f = <T,>(value: T) => ({ value, source_url: "https://api.github.com/repos/cjpais/Handy", field: "x", fetched_at: at });
// Shape of data/cards/handy.json (scripts/refresh.py), values from the 2026-11-01 fetch.
const handy: CardEvidence = {
  slug: "handy",
  name: "Handy",
  desc: "Speech to text application",
  homepage: "https://handy.computer/",
  repo: "cjpais/Handy",
  maker: { login: "cjpais", name: "CJ Pais", x: "cj_pais", type: "User" },
  fetched_at: at,
  facts: {
    installs_365d: f(16422),
    installs_90d: f(6595),
    installs_30d: f(3431),
    cask_deprecated: f(false),
    stars: f(35898),
    license: f("MIT"),
    created_at: f("2025-02-13"),
    pushed_at: f("2026-10-27"),
    archived: f(false),
    releases: f(66),
    release_downloads: f(1523748),
    latest_release: f("2026-10-03"),
    oldest_release_seen: f("2025-06-16"),
    first_release: f("2025-06-16"),
    release_months_12: f(10),
    homepage_status: f(200),
  },
};
const with_ = (facts: Partial<CardEvidence["facts"]>): CardEvidence => ({ ...handy, facts: { ...handy.facts, ...facts } });

test("a live app gets its earned tier, a receipt per number and a claim link", () => {
  const { tier, data } = proofCard(handy, "2026-11-01");
  assert.equal(tier, "gold");
  assert.equal(data.figure.amount, "16,422");
  assert.equal(data.stamp, "Deploying since 2025");
  assert.ok(data.receipts.every((r) => r.url?.startsWith("https://")));
  assert.match(data.claimUrl ?? "", /issues\/new\?title=Claim%20or%20remove/);
});

test("a release count read only in part is shown as a floor", () => {
  const { data } = proofCard(with_({ releases: f(100), first_release: f(null) }), "2026-11-01");
  assert.equal(data.stats.find((s) => s.label === "Releases")?.value, "100+");
  assert.equal(data.stamp, "On GitHub since 2025");
});

test("bot protection on the homepage still counts as the site answering", () => {
  for (const code of [401, 403, 429]) assert.equal(proofCard(with_({ homepage_status: f(code) }), "2026-11-01").tier, "gold");
});

test("a dead homepage, a deprecated cask or an archived repo is not verified", () => {
  for (const facts of [{ homepage_status: f(404) }, { homepage_status: f(503) }, { homepage_status: f(null) }, { cask_deprecated: f(true) }, { archived: f(true) }]) {
    const { tier, data } = proofCard(with_(facts), "2026-11-01");
    assert.equal(tier, null);
    assert.equal(data.provenance, "Not verified");
  }
});

test("a Mac App Store or Sparkle release counts as a recent release", () => {
  const stale = with_({ latest_release: f("2026-06-01") }); // GitHub release older than 90 days
  assert.equal(proofCard(stale, "2026-11-01").tier, "common");
  const store = { ...stale, facts: { ...stale.facts, app_store: f({ version: "2.8.0", date: "2026-10-26", price: 9.99, store_url: null }) } };
  assert.equal(proofCard(store, "2026-11-01").tier, "gold");
  const feed = { ...stale, facts: { ...stale.facts, sparkle: f({ version: "0.83.0", date: "2026-10-31" }) } };
  assert.equal(proofCard(feed, "2026-11-01").tier, "gold");
});

test("a builder's shipped.json shows on the receipts but never changes the tier", () => {
  const claimed = { ...handy, facts: { ...handy.facts, homepage_status: f(404), shipped_json: f({ shipped: "2024-01-01" }) } };
  const { tier, data } = proofCard(claimed, "2026-11-01");
  assert.equal(tier, null);
  assert.ok(data.receipts.some((r) => r.what === "Shipped, says the builder" && r.value === "2024-01-01"));
});

test("a priced paid alternative puts the estimated replacement spend on the card, with its receipts and assumptions", () => {
  const price = {
    year_one_usd: 39.99,
    alternative: "Example Pro",
    alternative_url: "https://example.com",
    price_url: "https://example.com/pricing",
    basis: "Personal, one-time license",
    fetched_at: "2026-11-04T18:00:00Z",
    listing_url: "https://alternativeto.net/software/handy-stt/",
    listing_read_at: "2026-11-04T18:23:00Z",
  };
  const { data } = proofCard({ ...handy, replacement: price }, "2026-11-04");
  assert.equal(data.figure.currency, true);
  assert.equal(data.figure.amount, "$656,716"); // 16,422 × $39.99, to the dollar
  assert.equal(data.figure.label, "Est. replacement spend, year one");
  assert.equal(data.stats[0].label, "Homebrew installs, 12 months");
  const r = data.receipts.find((x) => x.what === "Price: Example Pro")!;
  assert.equal(r.url, "https://example.com/pricing");
  assert.ok(data.receipts.some((x) => x.what === "Listed as a paid alternative" && x.url === price.listing_url));
  assert.match(data.method ?? "", /not unique users or continued use/);
  // No price, no license, or no installs: no dollar figure.
  assert.equal(proofCard(handy, "2026-11-04").data.figure.currency, false);
  assert.equal(proofCard({ ...handy, replacement: price, facts: { ...handy.facts, license: f(null) } }, "2026-11-04").data.figure.currency, false);
  assert.equal(proofCard({ ...handy, replacement: price, facts: { ...handy.facts, installs_365d: f(null) } }, "2026-11-04").data.figure.currency, false);
});
