# Decisions

Source key: **N** = Neeraj's own words · **A** = Aside's suggestion, kept · **R** = Neeraj's answer in the 2026-10-31 planning rounds (Claude Code).

## Decided
| # | Decision | Source |
|---|---|---|
| 1 | **Brand: Deployership.** deployership.com, .dev, .app and .cards were unregistered on 2026-10-31 (RDAP 404; Verisign "No match"). Nothing bought yet. | N, 10-31: "Make it the brand" |
| 2 | **Scope: everything discussed ships as v1.** No cut-down v0. | N, 10-31: "building everything discussed directly as v1" |
| 3 | **One lifecycle, one card system:** idea, then validated, then building, then shipped, then the open-source collection. | N, 10-30 ("GitHub for normies", "idea tracker for many", "pitch deck for many", "visibility for tools", "collection of nice open source software"); R1-Q1 |
| 4 | **3D reflective cards that celebrate small builders,** shareable on social media, giving them credibility. | N, 10-30 |
| 5 | **A dollar figure on cards** is the viral hook. | N, 10-30: "your apps could be worth $" |
| 6 | **A validation layer** tells developers what is worth building, and **open-sourcing is rewarded.** | N, 10-30 |
| 7 | **Earned from evidence, never bought or self-reported.** Every number has a receipt. | A, kept |
| 8 | **Free, no money through the product.** | N (owner constraint) |
| 9 | **Card shape: landscape credential.** Metal for Common to Gold, holo only for Secret rare. | R1-Q6; look A |
| 10 | **Value given away** (where install data exists) = Homebrew installs in the last 365 days × the year-one cost of the **cheapest paid alternative listed** on AlternativeTo (or OpenAlternative). Looked up by hand; both page URLs and the date are the receipt. Year-one cost = annual plan, or monthly × 12, or a one-time license price; lowest paid tier. Labeled "at least". | R1-Q3, R2-Q1, R2-Q2, R3-Q1, R3-Q4 |
| 11 | **Series 1** (the collection's first drop) = **24 solo or small-team makers with an X handle**, and only apps with a listed paid alternative. 38 candidates qualify on maker + handle (2026-10-31). Claude does the AlternativeTo lookups. The first run (10-31 18:35) hit a Cloudflare rate limit after 1 of 38; a slow retry (60 s between pages, stop at any block) is scheduled for 2026-11-01 10:00 ET. | R1-Q4, R3-Q2, R4-Q3; N 10-31: "Retry slowly tomorrow" |
| 12 | **Preview 5 builders** privately before launch (Neeraj sends the DMs by hand). | R2-Q3 |
| 13 | **Public repo, MIT.** Claim or remove an unclaimed card = open a GitHub issue. | R2-Q4 |
| 14 | **Metrics:** Vercel Web Analytics page views + counting X posts that link the site, by hand. No tracking pixels. | R4-Q4 |
| 15 | Facts, not verdicts; unclaimed cards show public data only; curated drops, no mass tagging; license hygiene. | A, kept |
| 16 | Folder `~/deployership`, its own git repo. | R4-Q2 (brand updated) |
| 25 | **The Unshipped mockup (real idea names) and the `system_profiler` sample (apps from Neeraj's Mac) stay out of the repo,** in gitignored `research/private/`. | N, 10-31: "Move them" |

## Superseded
- "Proof, not lists" and "Mac first" as the frame (A, 10-30): replaced by the lifecycle (#3). Mac and Homebrew data stay as evidence sources.
- The weekend-v0 scope and the ~Nov 10 launch (R1-Q2, R1-Q5): replaced by v1 scope (#2) and the Dec 1 launch (#17).
- "Rebuild cost leads the card" (A): replaced by #18 (value given away leads when available).
- SHIPPED stamp + "follow for Dec 1" teaser, no waitlist (R3-Q3): moot, the idea side is in v1. The shipped seal is the Deployership seal.
- Names Shelflife, Unshipped (as the brand), shelf.cards, OS²: replaced by #1.

## Decided 2026-10-31 (recommended defaults, accepted)
Source for every row: N, 10-31: "Accept all defaults".

| # | Decision |
|---|---|
| 17 | **Launch Tue Dec 1, 2026.** Wrapped season fits the year-in-review Unshipped card. Previews go out the week of Nov 23. Pledges due Dec 31 give a second share wave in January. |
| 18 | **Dollar-figure order:** value given away (#10) when install data and a listed paid alternative exist; otherwise **rebuild cost** (`scc` COCOMO, a ±25% range) computed in a public GitHub Actions run, with the run log URL + commit SHA as the receipt. Market value only opt-in. Ideas get no dollar figure. |
| 19 | **The idea side is called Unshipped** ("your unshipped ideas"; the Unshipped card). |
| 20 | **Sign-in: GitHub OAuth + email magic link** (Supabase Auth). Claiming a shipped card still needs GitHub. |
| 21 | **Validation uses both signals:** "I'd use this" votes on public idea cards, and Wanted cards from anonymous, opt-in Mac-scan demand. |
| 22 | **"Resurrect" is a copyable prompt** the user runs in their own AI (Claude Code, Lovable, ChatGPT). Zero cost to us. |
| 23 | **Market value is in v1, built last:** Stripe restricted read-only keys, encrypted at rest, deletable by the builder. |
| 24 | **No Raycast extension or signed Mac app in v1.** `npx deployership` covers the developer path. |

## Owner actions (not decisions)
- Buy deployership.com (unregistered on 2026-10-31; price not checked).
- Check whether @deployership is free on X.
- Pick the 24 Series 1 apps from `research/data/series1-alternatives.md` once it exists.
