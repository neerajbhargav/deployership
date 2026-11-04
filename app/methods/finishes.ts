// The five finishes in words, built from the thresholds tierOf checks (lib/evidence.ts), so the copy cannot drift from the rules.
import { RULES, TIER_NAME, type EarnedTier } from "../../lib/evidence.ts"; // relative, so node --test can load it

const n = (x: number) => x.toLocaleString("en-US");
const R = RULES;

export const FINISHES: { tier: EarnedTier; name: string; rule: string; short: string; verifies: string }[] = [
  {
    tier: "common",
    name: TIER_NAME.common,
    rule: `A release exists, and the homepage answered when it was checked in the last ${R.checkedWithinDays} days.`,
    short: "Live: a release exists and the homepage answers.",
    verifies: "The app exists, can be downloaded, and its site is up.",
  },
  {
    tier: "foil",
    name: TIER_NAME.foil,
    rule: `Common, plus a first release ${R.foilFirstReleaseDays} or more days ago and a release in the last ${R.foilLatestReleaseDays} days.`,
    short: `Out for ${R.foilFirstReleaseDays} days or more, with a release in the last ${R.foilLatestReleaseDays}.`,
    verifies: "It has been out for months and is still being released.",
  },
  {
    tier: "holo",
    name: TIER_NAME.holo,
    rule: `Foil, plus ${n(R.holoInstalls)} or more Homebrew installs in the last 12 months, or ${n(R.holoDownloads)} or more release downloads.`,
    short: `Foil, and ${n(R.holoInstalls)} installs in a year or ${n(R.holoDownloads)} downloads.`,
    verifies: "It is installed or downloaded often.",
  },
  {
    tier: "gold",
    name: TIER_NAME.gold,
    rule: `Holo, plus a release in ${R.goldReleaseMonths} or more of the last 12 complete calendar months. The current month is left out, so a card never drops a finish on the 1st.`,
    short: `Holo, with releases in ${R.goldReleaseMonths} of the last 12 months.`,
    verifies: "It ships a release almost every month.",
  },
  {
    tier: "secret",
    name: TIER_NAME.secret,
    rule: `Gold, plus an open-source license on public code, and ${n(R.secretInstalls)} or more Homebrew installs in the last 12 months or a staff pick.`,
    short: `Gold, open source, and ${n(R.secretInstalls)} installs in a year.`,
    verifies: "All of the above, with public code and many installs.",
  },
];
