import { test } from "node:test";
import assert from "node:assert/strict";
import { milestonesOf, reachedLabel, updateMilestones } from "../lib/milestones.ts";
import type { CardEvidence } from "../lib/proof.ts";

const at = "2026-11-01T01:19:02Z";
const f = <T,>(value: T, source_url = "https://api.github.com/repos/p0deje/Maccy") => ({ value, source_url, field: "x", fetched_at: at });
// Shape of data/cards/maccy.json, values from the 2026-11-01 fetch.
const maccy: CardEvidence = {
  slug: "maccy",
  name: "Maccy",
  desc: "Clipboard manager",
  homepage: "https://maccy.app/",
  repo: "p0deje/Maccy",
  maker: { login: "p0deje", name: "Alex Rodionov", x: "p0deje", type: "User" },
  fetched_at: at,
  facts: {
    installs_365d: f(111017, "https://formulae.brew.sh/api/cask/maccy.json"),
    installs_90d: f(24517),
    installs_30d: f(8404),
    cask_deprecated: f(false),
    stars: f(22159),
    license: f("MIT"),
    created_at: f("2018-01-31"),
    pushed_at: f("2026-10-26"),
    archived: f(false),
    releases: f(92),
    release_downloads: f(2861809),
    latest_release: f("2026-10-26"),
    oldest_release_seen: f("2018-01-31"),
    first_release: f("2018-01-31"),
    release_months_12: f(4),
    homepage_status: f(200, "https://maccy.app/"),
    app_store: f({ version: "2.8.0", date: "2026-10-26", price: 9.99, store_url: "https://apps.apple.com/us/app/maccy/id1527619437" }),
  },
};
const with_ = (facts: Partial<CardEvidence["facts"]>, fetched_at = at): CardEvidence => ({ ...maccy, fetched_at, facts: { ...maccy.facts, ...facts } });
const ids = (e: CardEvidence) => milestonesOf(e).reached.map((r) => r.id);

test("a long-lived, widely installed app with a 2.x version reaches all four milestones, each with its receipt", () => {
  const { reached, below } = milestonesOf(maccy);
  assert.deepEqual(reached.map((r) => r.id), ["v1", "one-year", "10k-installs", "1m-downloads"]);
  assert.deepEqual(below, []);
  const installs = reached.find((r) => r.id === "10k-installs")!;
  assert.equal(installs.receipts[0].value, 111017);
  assert.equal(installs.receipts[0].source_url, "https://formulae.brew.sh/api/cask/maccy.json");
  assert.equal(reached.find((r) => r.id === "v1")!.receipts[0].value, "2.8.0");
});

test("below a threshold is recorded as checked, so a later crossing can be dated", () => {
  const young = with_({
    installs_365d: f(9999),
    release_downloads: f(999_999),
    first_release: f("2026-03-01"),
    oldest_release_seen: f("2026-03-01"),
    created_at: f("2026-02-20"),
    app_store: f({ version: "0.9.3", date: "2026-10-26", price: 0, store_url: null }),
  });
  assert.deepEqual(milestonesOf(young), { reached: [], below: ["v1", "one-year", "10k-installs", "1m-downloads"] });
});

test("what the evidence cannot show is neither reached nor below", () => {
  // 100+ releases: the download total is a floor and the first release is older than the oldest read.
  const paged = with_({ release_downloads: f(400_000), first_release: f(null), oldest_release_seen: f("2026-06-01"), app_store: undefined });
  const { reached, below } = milestonesOf(paged);
  assert.ok(!reached.some((r) => ["v1", "one-year", "1m-downloads"].includes(r.id)));
  assert.ok(!below.some((id) => ["v1", "one-year", "1m-downloads"].includes(id)));
  // Prereleases and calendar versions say nothing about 1.0.
  for (const version of ["4.4.0-beta.6", "2026.4"]) {
    const e = with_({ app_store: f({ version, date: null, price: null, store_url: null }) });
    assert.ok(!ids(e).includes("v1") && !milestonesOf(e).below.includes("v1"), version);
  }
});

test("one year alive needs the app verified live on the day it was read", () => {
  assert.ok(!ids(with_({ homepage_status: f(404) })).includes("one-year"));
  assert.ok(!ids(with_({ archived: f(true) })).includes("one-year"));
  assert.ok(ids(with_({ first_release: f(null), oldest_release_seen: f("2020-05-01") })).includes("one-year"));
  // Releases read from 2026 in a repo from 2019: older releases may have been deleted, so it can't show "below".
  assert.ok(!milestonesOf(with_({ first_release: f("2026-05-21"), oldest_release_seen: f("2026-05-21"), created_at: f("2019-08-14") })).below.includes("one-year"));
});

test("a milestone passed before the first fetch reads 'reached by', a later crossing reads 'between'", () => {
  const day1 = with_({ installs_365d: f(9_800) });
  const day2 = with_({ installs_365d: f(10_050) }, "2026-11-02T09:20:00Z");
  const first = updateMilestones(null, [day1]);
  assert.equal(first.milestones.maccy?.["1m-downloads"]?.first_seen, "2026-11-01");
  assert.equal(reachedLabel(first.milestones.maccy!["1m-downloads"]!), "Reached by 2026-11-01");
  assert.equal(first.milestones.maccy?.["10k-installs"], undefined);

  const second = updateMilestones(first, [day2]);
  const crossed = second.milestones.maccy!["10k-installs"]!;
  assert.deepEqual([crossed.after, crossed.first_seen, crossed.receipts[0].value], ["2026-11-01", "2026-11-02", 10_050]);
  assert.equal(reachedLabel(crossed), "Reached between 2026-11-01 and 2026-11-02");
  // Already reached: the first-seen record and its receipt never move, even if the number drops back.
  const third = updateMilestones(second, [with_({ installs_365d: f(9_000) }, "2026-11-03T09:20:00Z")]);
  assert.deepEqual(third.milestones.maccy!["10k-installs"], crossed);
});

test("a milestone that becomes visible only through a new source is not dated as a crossing", () => {
  const before = updateMilestones(null, [with_({ app_store: undefined })]); // no version known: v1 unknown
  const after = updateMilestones(before, [with_({}, "2026-11-02T09:20:00Z")]);
  assert.equal(reachedLabel(after.milestones.maccy!.v1!), "Reached by 2026-11-02");
});
