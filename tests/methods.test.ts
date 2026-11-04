import { test } from "node:test";
import assert from "node:assert/strict";
import { tierOf, type Evidence } from "../lib/evidence.ts";
import { FINISHES } from "../app/methods/finishes.ts";

// The words on /methods and the landing page come from RULES. These literals are the rules as decided
// (CARD-SYSTEM.md, DECISIONS.md #40); if a threshold changes, this test and the docs change together.
test("the published finish rules say exactly what the decided thresholds are", () => {
  const rule = Object.fromEntries(FINISHES.map((f) => [f.tier, f.rule]));
  assert.equal(rule.common, "A release exists, and the homepage answered when it was checked in the last 7 days.");
  assert.equal(rule.foil, "Common, plus a first release 180 or more days ago and a release in the last 90 days.");
  assert.equal(rule.holo, "Foil, plus 10,000 or more Homebrew installs in the last 12 months, or 1,000,000 or more release downloads.");
  assert.match(rule.gold, /^Holo, plus a release in 10 or more of the last 12 complete calendar months\./);
  assert.equal(rule.secret, "Gold, plus an open-source license on public code, and 50,000 or more Homebrew installs in the last 12 months or a staff pick.");
});

test("the Holo line sits where tierOf draws it", () => {
  const foil: Evidence = { homepageLive: true, checkedOn: "2026-10-31", latestRelease: "2026-10-03", oldestReleaseSeen: "2025-01-01", releaseMonths12: 3, installs365: 9_999, releaseDownloads: 0, osiLicense: true };
  assert.equal(tierOf(foil, "2026-10-31").tier, "foil");
  assert.equal(tierOf({ ...foil, installs365: 10_000 }, "2026-10-31").tier, "holo");
});
