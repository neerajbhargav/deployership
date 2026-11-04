// Tier rules (docs/CARD-SYSTEM.md, DECISIONS.md #40). Pure: the evidence script and the proof page share them.
// A tier is earned only from fetched evidence, never chosen, and every step says what it verified.

export type Evidence = {
  homepageLive: boolean | null; // null: not checked
  checkedOn: string; // YYYY-MM-DD of the homepage check
  latestRelease: string | null;
  oldestReleaseSeen: string | null; // first release, or a lower bound when releases were paged out
  releaseMonths12: number; // calendar months with a release, of the last 12
  installs365: number | null; // Homebrew install events, last 365 days
  releaseDownloads: number | null; // app files only (reference/downloads.py)
  osiLicense: boolean;
  staffPick?: boolean;
};

export type EarnedTier = "common" | "foil" | "holo" | "gold" | "secret";

// Shared by the client card and server routes, so it lives outside the "use client" module.
export const TIER_NAME: Record<EarnedTier | "unminted", string> = {
  common: "Common",
  foil: "Foil",
  holo: "Holo",
  gold: "Gold",
  secret: "Secret rare",
  unminted: "Unminted",
};

// The thresholds, in one place, so /methods prints exactly what tierOf checks.
export const RULES = {
  checkedWithinDays: 7, // the homepage check counts for a week
  foilFirstReleaseDays: 180,
  foilLatestReleaseDays: 90,
  holoInstalls: 10_000, // Homebrew installs, last 365 days
  holoDownloads: 1_000_000, // release downloads, app files only
  goldReleaseMonths: 10, // of the last 12 complete calendar months
  secretInstalls: 50_000,
} as const;

const daysBetween = (from: string, to: string) => Math.round((Date.parse(to) - Date.parse(from)) / 86_400_000);
const n = (x: number) => x.toLocaleString("en-US");

export function tierOf(e: Evidence, today: string): { tier: EarnedTier | null; reasons: string[] } {
  const reasons: string[] = [];
  if (!e.latestRelease || e.homepageLive !== true || daysBetween(e.checkedOn, today) > RULES.checkedWithinDays) return { tier: null, reasons };
  reasons.push(`Verified live: a release exists and the homepage answered on ${e.checkedOn}`);

  if (!e.oldestReleaseSeen || daysBetween(e.oldestReleaseSeen, today) < RULES.foilFirstReleaseDays || daysBetween(e.latestRelease, today) > RULES.foilLatestReleaseDays)
    return { tier: "common", reasons };
  reasons.push(`Out since ${e.oldestReleaseSeen} or earlier, with a release on ${e.latestRelease}`);

  const installs = e.installs365 ?? 0;
  const downloads = e.releaseDownloads ?? 0;
  if (installs < RULES.holoInstalls && downloads < RULES.holoDownloads) return { tier: "foil", reasons };
  reasons.push(installs >= RULES.holoInstalls ? `${n(installs)} Homebrew installs in the last 12 months` : `${n(downloads)} release downloads`);

  if (e.releaseMonths12 < RULES.goldReleaseMonths) return { tier: "holo", reasons };
  reasons.push(`Releases in ${e.releaseMonths12} of the last 12 complete months`);

  if (!e.osiLicense || (installs < RULES.secretInstalls && !e.staffPick)) return { tier: "gold", reasons };
  reasons.push(e.staffPick ? "Open-source license, and a staff pick" : `Open-source license, and ${n(installs)} installs in 12 months`);
  return { tier: "secret", reasons };
}
