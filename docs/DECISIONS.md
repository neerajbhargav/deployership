# Decisions

Source key: **N** = Neeraj's own words · **A** = Aside's suggestion, kept · **R** = Neeraj's answer in the 2026-10-31 planning rounds (Claude Code).

## Decided
| # | Decision | Source |
|---|---|---|
| 1 | **Brand: Deployership.** deployership.com, .dev, .app and .cards were unregistered on 2026-10-31 (RDAP 404; Verisign "No match"). Nothing bought yet. | N, 10-31: "Make it the brand" |
| 2 | **Scope: everything discussed ships as v1.** No cut-down v0. Amended by #29: only part of v1 is needed for the Dec 1 launch. | N, 10-31: "building everything discussed directly as v1" |
| 3 | **One lifecycle, one card system:** idea, then validated, then building, then shipped, then the open-source collection. | N, 10-30 ("GitHub for normies", "idea tracker for many", "pitch deck for many", "visibility for tools", "collection of nice open source software"); R1-Q1 |
| 4 | **3D reflective cards that celebrate small builders,** shareable on social media, giving them credibility. | N, 10-30 |
| 5 | **A dollar figure on cards** is the viral hook. | N, 10-30: "your apps could be worth $" |
| 6 | **A validation layer** tells developers what is worth building, and **open-sourcing is rewarded.** Amended by #36: it shows interest and what people already pay for, never that something should be built. | N, 10-30 |
| 7 | **Earned from evidence, never bought or self-reported.** Every number has a receipt. | A, kept |
| 8 | **Free, no money through the product.** | N (owner constraint) |
| 9 | **Card shape: landscape credential.** Metal for Common to Gold, holo only for Secret rare. | R1-Q6; look A |
| 10 | **Value given away** (where install data exists) = Homebrew installs in the last 365 days × the year-one cost of the **cheapest paid alternative listed** on AlternativeTo (or OpenAlternative). Looked up by hand; both page URLs and the date are the receipt. Year-one cost = annual plan, or monthly × 12, or a one-time license price; lowest paid tier. Labeled "at least". Amended by #31: renamed "Estimated replacement spend", no "at least". | R1-Q3, R2-Q1, R2-Q2, R3-Q1, R3-Q4 |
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
| 18 | **Dollar-figure order:** value given away (#10) when install data and a listed paid alternative exist; otherwise **rebuild cost** (`scc` COCOMO, a ±25% range) computed in a public GitHub Actions run, with the run log URL + commit SHA as the receipt. Market value only opt-in. Ideas get no dollar figure. Amended by #31 (name) and #32 (no ±25% range). |
| 19 | **The idea side is called Unshipped** ("your unshipped ideas"; the Unshipped card). |
| 20 | **Sign-in: GitHub OAuth + email magic link** (Supabase Auth). Claiming a shipped card still needs GitHub. |
| 21 | **Validation uses both signals:** "I'd use this" votes on public idea cards, and Wanted cards from anonymous, opt-in Mac-scan demand. Amended by #36: votes are interest, not demand. |
| 22 | **"Resurrect" is a copyable prompt** the user runs in their own AI (Claude Code, Lovable, ChatGPT). Zero cost to us. |
| 23 | **Market value is in v1, built last:** Stripe restricted read-only keys, encrypted at rest, deletable by the builder. Amended by #30: built after launch. Amended by #33: revenue, not profit; a scenario, not an appraisal. |
| 24 | **No Raycast extension or signed Mac app in v1.** `npx deployership` covers the developer path. |

## Decided 2026-10-31 (Slice 1 design calls)
Source for every row: N, 10-31: "Accept all three". Rules and taglines live in `lib/unshipped.ts` (`BUILDERS`, `builderType`).

| # | Decision |
|---|---|
| 26 | **Builder type comes from fixed rules, first match wins:** under 5 ideas = The Lurker ("Reads every launch. Saves the ideas for later."); live/ideas ≥ 30% or live/got-code ≥ 50% = The Finisher ("Starts few, ships most."); got-code/ideas < 25% = The Architect ("Plans it all. Builds a little."); got-code/ideas ≥ 50% and live/got-code < 35% = The Repo Collector ("Ships code fast, ships URLs less often."); top cause of death "a newer idea showed up" or "someone already built it" = The Pivoter ("Moves on the moment the ground shifts."); otherwise The Serial Starter ("Always one new idea away."). |
| 27 | **On Unshipped cards the seal sits in the bottom-right corner** and replaces the separate "Unminted" corner stamp (the seal already says it). |
| 28 | **Date floor for imported ideas: 2022-11-30** (ChatGPT's public launch). An idea dated earlier, or in the future, is treated as invented and dropped with its reason. |

## Decided 2026-10-31 (launch scope)
Source for every row: N, 10-31, pasted review notes (Aside's review). Detail in BUILD-PLAN.md "Launch scope".

| # | Decision |
|---|---|
| 29 | **Launch-critical for Dec 1:** Slices 0, 1 and 2, the share pieces, and the Your Mac card. **Slices 3, 4 and 6 ship after launch.** Amends #2. |
| 30 | **Stripe market value ships after launch.** Amends #23. |

## Decided 2026-10-31 (review 2)
Source for every row: N, 10-31, pasted Aside review 2 (19:45). The proposed tier rules in CARD-SYSTEM.md are not decided; they wait for Neeraj.

| # | Decision |
|---|---|
| 31 | **"Value given away" is renamed "Estimated replacement spend",** shown with its assumptions: install events are not unique users or continued use, and users might never have bought the alternative. No "at least". Amends #10 and #18. |
| 32 | **Rebuild cost shows one number labeled "estimate".** No ±25% range until the method is calibrated against projects with known cost. Amends #18. |
| 33 | **Market valuation is a scenario, not an appraisal.** Stripe gives revenue, not profit: profit needs builder-entered expenses with their provenance, otherwise the card shows a clearly labeled revenue-based scenario. Multiples are assumptions. Replacement spend, rebuild cost and market valuation stay visibly distinct and are never added together. Amends #23. |
| 34 | **Release downloads count app files only** (`reference/downloads.py`: installers plus the file type the cask installs). The card says "Release downloads"; the receipt says "installers only; may include auto-updates; not unique users". |
| 35 | **Receipts on production proof pages are clickable source links** with the original `fetched_at` kept. |
| 36 | **Votes measure interest, not demand.** A vote can carry the voter's problem, current workaround, willingness to test and a beta sign-up. Observed installs stay apart from hand-picked apps. Dedupe and anti-abuse rules come before any scan aggregate. Nothing claims a developer should build something. Amends #6 and #21. |
| 37 | **Unshipped privacy:** titles are hidden by default; before sharing, the page lists exactly what the link makes public; the pasted reply and chat titles never leave the browser; copy never implies the link is secret (it is encoded, not encrypted). |
| 38 | **Unshipped provenance and import accuracy:** cards say "Self-reported" (or "Imported from history" for an export or `npx deployership`) and never get a verified tier from client-supplied counts. Dates must be real calendar dates; "got code" counts only explicit `has_code: true`, never a stage; replies must carry `"deployership": "unshipped/v1"` and an explicit `history_access`; users can correct ideas before sharing. |
| 39 | **No app is ever called "safe".** Pages state checkable facts instead (PRODUCT.md piece 9). |
| 40 | **Tiers keep the current table, with Holo rule (a):** Holo = Foil AND (Homebrew installs 365d ≥ 10,000 OR release downloads ≥ 1,000,000), where release downloads count app files only (#34). The review-2 tier proposal is not adopted. Source: N, 10-31: "(a) Keep downloads". |
| 42 | **Names, final:** the brand stays **Deployership**; the card for a shipped app is the **Deployership card**; **Unshipped** means a project that is being worked on and has not shipped yet (not a list of dead ideas). Source: N, 11-04: "the brand name stays deployership and the card is deployership card and the unshipped is used for projects being worked on and not shipped yet". |
| 43 | **Unshipped is one card per project in progress,** a matte "not yet shipped" card that mints into a Deployership card when it ships. The AI-chat import stays, as a quick way to find and add your in-progress projects: no cause of death, no builder type, no dead ideas. Supersedes the recap card of #19 and #26. Source: N, 11-04: "Both". |
| 44 | **Realignment for launch:** Deployership cards get the estimated replacement spend (#31) where a priced paid alternative exists, and the homepage leads with a Deployership card. The collection keeps organization apps, and the post-launch features stay visible. Source: N, 11-04 (picked "Dollar figure on cards" and "Lead with the Deployership card" only). |
| 41 | **The rest of Slice 5 is built now, before launch:** collection pages, shelves, builder and milestone cards, and the Wanted board. The launch order stays: the launch-critical set from #29 comes first. Source: N, 10-31 20:57: "build the whole thing end to end, get initial product direction and build accordingly". |

## Defaults set 2026-12-16 (Aside, from the documented criteria; Neeraj can veto any)

| # | Decision | Source |
|---|---|---|
| 45 | **Series 1 = the 24 qualifying apps minus TaskExplorer.** Of the 25 that qualify (`research/data/series1-alternatives.md`), TaskExplorer is dropped: it is objective-see's third app in the drop (LuLu and KnockKnock stay), it has no official price on file, and it has the fewest installs of the three. Picks are in `data/series1.json`, ordered by Homebrew installs (365 d). | Aside default, 12-16; #11 |
| 46 | **Reveal schedule moves to Mon Jan 4 to Fri Jan 15, 2027**, two cards a day at 14:00 UTC (9 AM ET), because the Dec 2 to 13 schedule passed with no launch. Move the dates if the launch day changes. | Aside default, 12-16 |
| 47 | **The removed-cards list fails closed in production** (`lib/claims.ts`, `REMOVALS_STRICT`): an unreadable list stops the build or keeps the last good page rather than republishing a card its builder removed. This follows the hard rule "Honor removals fast." | Aside default, 12-16; STATUS 11-04 proposal |
| 48 | **Unshipped prompt phone test:** stays open. The /unshipped page was last checked at 390 px on Nov 4 (not re-checked Dec 16); running the prompt in ChatGPT or Claude on his own phone stays his (it needs his chat history). | Aside, 12-16 |

## Owner actions (not decisions)
- Buy deployership.com. Reported by Aside on 10-31, not verified here: unregistered; Porkbun lists .com + .net at $21.07; .dev at $8.75 for the first year, renewing at $12.87.
- Check whether @deployership is free on X.
- Pick the 24 Series 1 apps from `research/data/series1-alternatives.md` once it exists.
