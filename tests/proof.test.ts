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

test("a dead homepage, a deprecated cask or an archived repo is not verified", () => {
  for (const facts of [{ homepage_status: f(404) }, { homepage_status: f(null) }, { cask_deprecated: f(true) }, { archived: f(true) }]) {
    const { tier, data } = proofCard(with_(facts), "2026-11-01");
    assert.equal(tier, null);
    assert.equal(data.provenance, "Not verified");
  }
});
