# Card system

All cards share one frame: a **landscape credential** (credit-card ratio). The material says the stage: an idea is matte, unminted stock; shipping "mints" it into metal; the tier sets the finish.

## Card types
| Card | Stage | Front shows | v1 slice |
|---|---|---|---|
| **Unshipped card** | Unshipped | N ideas · got code · live · pipeline bar · the one you keep coming back to · top cause of death · builder type · "What's in yours?" | 1 |
| **Idea card** | Unshipped / Validated | One idea: first mentioned, chats it came up in, "N people are interested" (interest, not demand), status | 3–4 |
| **Pledge card** | Building | "Shipping X by <date>"; on the deadline it becomes shipped-or-not | 4 |
| **Deployership card** | Shipped | App icon, name, maker, one line, dollar figure, 3–4 proof stats, tier, serial | 2 |
| **Builder card** | Shipped | All of a maker's cards ("4 live · 2 Holo · deploying since 2024") | 5 |
| **Milestone card** | Shipped | v1.0, one year alive, 10K installs, 1M downloads, "Bounty claimed" | 5 |
| **Your Mac card** | Collection | "41 apps · 9 open source · your Mac runs $X of free software built by N indie builders" | 5 |
| **Wanted card** | Validated | A paid app seen on N opted-in scanned Macs (observed installs, kept apart from apps people pick by hand) × its price = estimated spend on that app. It never says an alternative should be built | 5 |

Unshipped card details: cause of death comes from a fixed list (someone already built it, a newer idea showed up, hit the payments or login wall, scope kept growing, never left the chat). Builder type comes from a fixed set of about 6 (The Repo Collector, The Serial Starter, The Architect, The Finisher, The Pivoter, The Lurker). Fixed labels keep cards comparable. Hide titles is one tap.

## Deployership card anatomy
**Front (what gets shared)**
- App icon as the central medallion, app name engraved, maker name/handle, one-line description (from Homebrew `desc` or the repo description; never written by us).
- The dollar figure, printed like currency: guilloche band, serial, foil seal with the tier name around its edge. The label underneath names the figure exactly, e.g. "Estimated replacement spend" or "Rebuild cost, estimate".
- 3 or 4 proof stats, e.g. "16,082 Homebrew installs · last 12 months", "66 releases", "updated 4 days ago", "MIT". Downloads read "Release downloads"; the receipt adds "installers only; may include auto-updates; not unique users".
- Stamp "DEPLOYING SINCE <year of first release>". Serial "#042 · SERIES 1" and a "First Edition" stamp for Series 1.
- Tiny monospace caps in the corners (Cloudflare Wallet style): slug, fetched date.

**Back (the receipts, tap to flip)**
- Every number on the front with its source URL, the exact field, and `fetched_at`. On production proof pages each source is a clickable link to the exact API or page URL, and the original `fetched_at` timestamp is kept (never rewritten on display).
- The dollar-figure method in one sentence, with its inputs.
- QR code to the live proof page `/p/[slug]`, so anyone looking at a screenshot can check it.
- "Builder? Claim or remove this card" (a GitHub issue link while unclaimed).

**Material**
- Common to Gold: brushed or procedural metal, engraved type, guilloche border, foil only on the seal. Seed the grain and the rosette from `sha256(slug)` so every card is unique.
- Secret rare: rainbow holo masked to the guilloche or the dollar figure (151-style technique; reference only, the code is GPL).
- Interaction: pointer tilt + gyroscope (react-parallax-tilt is the MIT default), light sweep, flip. Must look great at 390px.

## Rarity tiers (initial thresholds; tune on real data)
Computed only from evidence, never chosen by the user (GitFC lets users pick rarity; that's why its cards mean nothing).

| Tier | Rule (all from API data) |
|---|---|
| Common | Verified live: a release or App Store version exists and the homepage responds, checked in the last 7 days |
| Foil | First release 180+ days ago AND a release in the last 90 days |
| Holo | Foil AND (Homebrew installs 365d ≥ 10,000 OR release downloads ≥ 1,000,000). Release downloads count app files only (DECISIONS.md #34, #40) |
| Gold | Holo AND releases in 10+ of the last 12 complete calendar months (the current month is left out, so a card can't drop a tier on the 1st) |
| Secret rare | Gold AND OSI license (public code) AND (installs 365d ≥ 50,000 OR staff pick). Keep to about 2–3% of cards |

How the rules read the evidence (from the 2026-11-01 spot check, docs/SPOT-CHECK.md; for Neeraj to confirm):
- **"The homepage responds":** any answer below 400, or 401, 403 or 429 (bot protection answering, so the site is up). 404, 410, 5xx or no answer is not live.
- **"A release":** a stable release on GitHub, the Mac App Store or a Sparkle feed. Prereleases (weekly builds, release candidates) are left out of "latest release" and the Gold month count, except for channel casks such as `thaw@beta`, which install prereleases by design.

### Proposed tier rules (review 2, 2026-10-31; not adopted)
Neeraj kept the table above with Holo rule (a) (DECISIONS.md #40). This proposal stays here for reference only. The problem it fixes: Gold's "releases in 10+ of the last 12 months" rewards churn, and a stable app that rarely needs a release can never reach it. The proposal keeps the five finishes as they look, but each one checks separate signals and says exactly what it verifies.

Signals, kept apart:
- **Maintained:** a release or a push to the repo in the last 365 days, and the Homebrew cask is not deprecated or disabled. No release cadence is required.
- **Established:** first release 180+ days ago. **Long-lived:** first release 2+ years ago.
- **Adopted:** Homebrew installs in the last 365 days (install events, not people). Release downloads are not used for tiers, because they include auto-updates.
- **Open:** an OSI license and public source.

| Finish | Rule | What it verifies |
|---|---|---|
| Common | A release or App Store version exists and the homepage responds (checked in the last 7 days) | It exists and can be downloaded |
| Foil | Common, established, maintained | Out for at least six months and still looked after |
| Holo | Foil and 10,000+ Homebrew installs in 12 months | Installed often |
| Gold | Holo, long-lived, and 25,000+ installs in 12 months | Installed widely for two or more years, still maintained |
| Secret rare | Gold, open, and 50,000+ installs in 12 months (or a staff pick) | All of the above, with public code |

On the 197 Series 1 candidates (`reference/tier_split.py`, 2026-10-31): Common 6%, Foil 71%, Holo 15%, Gold 5%, Secret rare 3%. Gold may be understated, because the oldest release seen is a lower bound for apps with many releases. Compare with the current rules: (a) corrected downloads 13/48/27/11/2%, (b) installs only 13/65/13/7/2%.

Most people's own projects have no Homebrew data, so they top out at Foil unless they have release downloads. That is expected; tiers stay hard to earn. Distribution on the 197 Series 1 candidates (2026-10-31): installs 365d median 3,228, p75 9,388, p90 26,213. Target a pyramid across the full catalog (about 45/30/15/8/2%) and adjust thresholds, never the evidence.

## Dollar figures
| Figure | Who gets it | Method | Receipt |
|---|---|---|---|
| **Estimated replacement spend** (leads when available; DECISIONS.md #31) | Free or open-source apps with Homebrew install data and a listed paid alternative | Homebrew installs (365d) × year-one cost of the cheapest paid alternative listed on AlternativeTo or OpenAlternative. Year-one cost = annual plan, or monthly × 12, or a one-time license price; lowest paid tier. Shown with its assumptions one tap away: install events are not unique users or continued use, and users might never have bought the alternative. No "at least". | Homebrew analytics URL, the AlternativeTo/OpenAlternative page, the price page, dates |
| **Rebuild cost** (otherwise; DECISIONS.md #18, #32) | Any project with public code | `scc` COCOMO (organic defaults), excluding vendor, generated and lockfiles. One number labeled "estimate"; no ± range until the method is calibrated against projects with known cost. Runs in a public GitHub Actions job, never on Neeraj's Mac. | Actions run URL + commit SHA |
| **Market valuation scenario** (opt-in; DECISIONS.md #33) | Builders who opt in after claiming | Stripe gives revenue, not profit. Either verified trailing-12-month revenue plus expenses the builder enters, each with its provenance, or a clearly labeled revenue-based scenario. The multiple (Acquire.com median SaaS profit multiple 3.9× as context) is an assumption shown as one. Never an appraisal. | "Revenue read with a read-only key", date; each expense's source |
| **Wanted spend** | Wanted cards | Opted-in scanned Macs running the paid app × its year-one cost. An estimate of spend on that app, not demand for an alternative. | Scan count + price page |

Rules: ideas get no dollar figure. Exact beats round ("$412,380"). Replacement spend, rebuild cost and market valuation stay visibly distinct: each has its own label and method, and they are never added together or shown as one "value". Label every estimate as an estimate, with its method one tap away; never call any figure an appraisal. Before launch, test each method on about 50 well-known apps so no figure is quote-tweetable as absurd. Optional meme card, kept off the credential: "Cost to build in 2016: $X. With AI agents in 2026: a few weekends."

## Real examples from the data
- Handy (cjpais/Handy): 35,898 stars, 66 releases, 1,523,624 release downloads (installers only; the old 6.19M counted updater manifests, see DATA-SOURCES.md), 16,423 Homebrew installs (365d), MIT. Regenerated 2026-10-31. OpenAlternative lists it as an alternative to Wispr Flow, Superwhisper and others.
- Stats (exelban/stats): 145,686 installs 365d, 12,441,893 release downloads (latest 100 releases), MIT.
- Facts-not-verdicts example: Ice has 58,663 installs in the last year but its latest GitHub release was 732 days ago (2026-10-31 data). Say exactly that.
