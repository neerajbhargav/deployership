# Spot check: cards against live sources

Slice 2's done criterion: check 10 cards by hand against live sources. This file records each run.

## 2026-11-01 01:17 UTC (run 1)

**Sample:** every 20th Series 1 candidate by Homebrew installs (positions 1, 21, …, 181 of 197), so no card was picked by hand: stats, freecad, tabby, osaurus, thaw@beta, activitywatch, virtualbuddy, emdash, openwhispr, atv-remote.

**Method:** each number was re-read from the live source by a separate path from `scripts/refresh.py`: `curl` on the Homebrew cask API, `gh api` with `jq` for GitHub, the download rule rewritten in `jq`, and `curl` on the homepage. The card files were fetched 2026-11-01 between 00:5x and 01:0x UTC.

**Result: 66 of 77 checks matched. All 11 differences are explained; two led to fixes.**

| Check | Matched | Differences |
|---|---|---|
| Homebrew installs, 365 days | 10 of 10 | none |
| License (SPDX) | 10 of 10 | none |
| Archived | 10 of 10 | none |
| Latest release (newest, any kind) | 10 of 10 | none |
| Latest release (GitHub "latest", no prereleases) | 8 of 10 | freecad, thaw@beta (see finding 2) |
| Release count (where every release was read) | 7 of 7 | none |
| Release downloads (app files, latest 100 releases) | 2 of 10 | 8 apps a few counts higher live (finding 1) |
| Homepage answers | 9 of 10 | activitywatch (finding 3) |

**Finding 1, downloads drift (no change).** The live counts were higher by 1 to 130 (at most 0.01%), all upward, because downloads continued in the 20 minutes between fetch and check. The card value is a point-in-time read and its receipt carries the read time.

**Finding 2, prereleases (fixed).** FreeCAD's newest GitHub releases are weekly builds and release candidates marked prerelease; the card showed 2026-10-28 while the stable release (the one Homebrew installs) is 2026-09-28. Prereleases also made the Gold month count look like constant releasing. Fix: "Latest release" and the Gold month count now leave out prereleases, except for channel casks such as `thaw@beta`, which install prereleases by design. FreeCAD's month count went from the weekly cadence to 4. The receipt field says which rule applied.

**Finding 3, bot protection (fixed).** ActivityWatch's homepage answered 200 to the fetch and 403 to the check an hour later, with the same browser user agent: bot protection. Treating 403 as "not live" would make cards flip day to day. Fix: 401, 403 and 429 count as the site answering (shown on the receipt as "bot protection; the site answered"); 404, 410, 5xx or no answer still fail. This is a reading of "the homepage responds" for Neeraj to confirm.

**Also found:** cask tokens can carry a channel (`thaw@beta`, `t3-code@nightly`). The card loader rejected the `@`, and the prebuilt page list stores it encoded, so `/p/thaw@beta` returned 404. Both fixed; these pages now render on demand.
