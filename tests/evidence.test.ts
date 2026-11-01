import { test } from "node:test";
import assert from "node:assert/strict";
import { tierOf, type Evidence } from "../lib/evidence.ts";

const TODAY = "2026-10-31";
// Real values from research/data/series1-candidates.json, regenerated 2026-10-31.
const handy: Evidence = {
  homepageLive: true,
  checkedOn: TODAY,
  latestRelease: "2026-10-03",
  oldestReleaseSeen: "2025-06-16",
  releaseMonths12: 10,
  installs365: 16423,
  releaseDownloads: 1523624,
  osiLicense: true,
};
const stats: Evidence = { ...handy, latestRelease: "2026-10-25", oldestReleaseSeen: "2024-09-08", releaseMonths12: 12, installs365: 145686, releaseDownloads: 12441893 };
const maccy: Evidence = { ...handy, latestRelease: "2026-10-26", oldestReleaseSeen: "2018-01-31", releaseMonths12: 4, installs365: 111028, releaseDownloads: 2861437 };

test("real apps land where the rules say", () => {
  assert.equal(tierOf(handy, TODAY).tier, "gold");
  assert.equal(tierOf(stats, TODAY).tier, "secret");
  assert.equal(tierOf(maccy, TODAY).tier, "holo");
});

test("no tier without a live homepage checked in the last 7 days", () => {
  assert.equal(tierOf({ ...handy, homepageLive: false }, TODAY).tier, null);
  assert.equal(tierOf({ ...handy, homepageLive: null }, TODAY).tier, null);
  assert.equal(tierOf({ ...handy, checkedOn: "2026-10-20" }, TODAY).tier, null);
  assert.equal(tierOf({ ...handy, latestRelease: null }, TODAY).tier, null);
});

test("each step needs its own evidence", () => {
  assert.equal(tierOf({ ...handy, latestRelease: "2026-07-01" }, TODAY).tier, "common"); // no release in 90 days
  assert.equal(tierOf({ ...handy, oldestReleaseSeen: "2026-06-01" }, TODAY).tier, "common"); // first release under 180 days ago
  assert.equal(tierOf({ ...handy, installs365: 9999, releaseDownloads: 999999 }, TODAY).tier, "foil");
  assert.equal(tierOf({ ...handy, installs365: null, releaseDownloads: 1_000_000 }, TODAY).tier, "gold"); // downloads alone reach Holo (#40)
  assert.equal(tierOf({ ...stats, osiLicense: false }, TODAY).tier, "gold");
  assert.equal(tierOf({ ...handy, installs365: 40000, staffPick: true }, TODAY).tier, "secret");
});

test("every tier explains what it verified", () => {
  const { reasons } = tierOf(handy, TODAY);
  assert.equal(reasons.length, 4);
  assert.match(reasons[0], /homepage answered/);
});
