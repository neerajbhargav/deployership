# Card system

All cards share one frame: a **landscape credential** (credit-card ratio). The material says the stage: an idea is matte, unminted stock; shipping "mints" it into metal; the tier sets the finish.

## Card types
| Card | Stage | Front shows | v1 slice |
|---|---|---|---|
| **Unshipped card** | Unshipped | N ideas · got code · live · pipeline bar · the one you keep coming back to · top cause of death · builder type · "What's in yours?" | 1 |
| **Idea card** | Unshipped / Validated | One idea: first mentioned, chats it came up in, "N people want this", status | 3–4 |
| **Pledge card** | Building | "Shipping X by <date>"; on the deadline it becomes shipped-or-not | 4 |
| **Deployership card** | Shipped | App icon, name, maker, one line, dollar figure, 3–4 proof stats, tier, serial | 2 |
| **Builder card** | Shipped | All of a maker's cards ("4 live · 2 Holo · deploying since 2024") | 5 |
| **Milestone card** | Shipped | v1.0, one year alive, 10K installs, 1M downloads, "Bounty claimed" | 5 |
| **Your Mac card** | Collection | "41 apps · 9 open source · your Mac runs $X of free software built by N indie builders" | 5 |
| **Wanted card** | Validated | A paid app on N scanned Macs × its price = what an open-source alternative would give away | 5 |

Unshipped card details: cause of death comes from a fixed list (someone already built it, a newer idea showed up, hit the payments or login wall, scope kept growing, never left the chat). Builder type comes from a fixed set of about 6 (The Repo Collector, The Serial Starter, The Architect, The Finisher, The Pivoter, The Lurker). Fixed labels keep cards comparable. Hide titles is one tap.

## Deployership card anatomy
**Front (what gets shared)**
- App icon as the central medallion, app name engraved, maker name/handle, one-line description (from Homebrew `desc` or the repo description; never written by us).
- The dollar figure, printed like currency: guilloche band, serial, foil seal with the tier name around its edge. Label underneath, e.g. "given away · at least".
- 3 or 4 proof stats, e.g. "16,082 Homebrew installs · last 12 months", "66 releases", "updated 4 days ago", "MIT".
- Stamp "DEPLOYING SINCE <year of first release>". Serial "#042 · SERIES 1" and a "First Edition" stamp for Series 1.
- Tiny monospace caps in the corners (Cloudflare Wallet style): slug, fetched date.

**Back (the receipts, tap to flip)**
- Every number on the front with its source URL, the exact field, and `fetched_at`.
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
| Holo | Foil AND (Homebrew installs 365d ≥ 10,000 OR release downloads ≥ 1,000,000) |
| Gold | Holo AND releases in 10+ of the last 12 months |
| Secret rare | Gold AND OSI license (public code) AND (installs 365d ≥ 50,000 OR staff pick). Keep to about 2–3% of cards |

Most people's own projects have no Homebrew data, so they top out at Foil unless they have release downloads. That is expected; tiers stay hard to earn. Distribution on the 197 Series 1 candidates (2026-10-31): installs 365d median 3,228, p75 9,388, p90 26,213. Target a pyramid across the full catalog (about 45/30/15/8/2%) and adjust thresholds, never the evidence.

## Dollar figures
| Figure | Who gets it | Method | Receipt |
|---|---|---|---|
| **Value given away** (leads when available) | Free or open-source apps with Homebrew install data and a listed paid alternative | Homebrew installs (365d) × year-one cost of the cheapest paid alternative listed on AlternativeTo or OpenAlternative. Year-one cost = annual plan, or monthly × 12, or a one-time license price; lowest paid tier. Shown as "at least" (Homebrew undercounts). | Homebrew analytics URL, the AlternativeTo/OpenAlternative page, the price page, dates |
| **Rebuild cost** (otherwise; DECISIONS.md #18) | Any project with public code | `scc` COCOMO (organic defaults), excluding vendor, generated and lockfiles, shown as a ±25% range. Runs in a public GitHub Actions job, never on Neeraj's Mac. | Actions run URL + commit SHA |
| **Market value** | Builders who opt in after claiming | Verified trailing-12-month profit × a 3–5× band (Acquire.com median SaaS profit multiple 3.9×) | "Verified with a read-only key", date |
| **Wanted value** | Wanted cards | Scanned Macs running the paid app × its year-one cost | Scan count + price page |

Rules: ideas get no dollar figure. Exact beats round ("$412,380"). Show a range when uncertain, label it an estimate, never call it an appraisal. Before launch, test each method on about 50 well-known apps so no figure is quote-tweetable as absurd. Optional meme card, kept off the credential: "Cost to build in 2016: $X. With AI agents in 2026: a few weekends."

## Real examples from the data
- Handy (cjpais/Handy): 35,448 stars, 66 releases, 6,192,280 release downloads, 16,082 Homebrew installs (365d), MIT. OpenAlternative lists it as an alternative to Wispr Flow, Superwhisper and others.
- Stats (exelban/stats): 145,470 installs 365d, 12.4M downloads, MIT.
- Facts-not-verdicts example: Ice has 58,663 installs in the last year but its latest GitHub release was 732 days ago (2026-10-31 data). Say exactly that.
