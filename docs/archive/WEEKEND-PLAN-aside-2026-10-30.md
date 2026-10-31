# Weekend plan: v0

Goal by Sunday night: a deployed site with 50 Series 1 app cards that look stunning, each with receipts and a share flow, plus a "paste your Mac apps" card. Launch post goes out the following weekday morning ET.

## In scope (v0)
1. **Offline data pipeline** (script, run locally, output committed as JSON)
   - Start from `research/data/series1-candidates.json` (197 apps). Hand-pick 50 for Series 1: variety of categories, builders with X handles where possible (38 have one), mix of tiers. Neeraj picks; the pipeline doesn't.
   - Enrich each: cask data, Homebrew analytics (30/90/365d), GitHub repo + full release list (for tier "releases in 10 of last 12 months"), App Store lookup if applicable, homepage liveness.
   - Compute tier and rebuild cost (`scc` COCOMO; see DATA-SOURCES.md). Store every value with `source_url` and `fetched_at`.
   - Also build a slim matching index for the scan page: lowercase `.app` name -> {cask token, name, desc, homepage, installs_365d, has_github, precomputed figures if any}. Keep it small enough to ship to the browser.
2. **Card component**: front/back flip, tilt + light sweep + gyroscope, metal material seeded from slug, guilloche $ band, tier variants, Secret rare holo. Phone-first.
3. **Pages**
   - `/` Series 1 grid (drop-style; cards can reveal by date later).
   - `/app/[slug]` proof page: big card, receipts in plain English, "Want your own? / Scan your Mac" CTA (Supabase Launch Week ticket layout + TrustMRR proof-page pattern, see INSPIRATION.md). Optional `/app/[slug].md` like TrustMRR.
   - `/scan`: textarea accepting either `ls /Applications` output (names only) or `system_profiler SPApplicationsDataType -json` output (richer: version, obtained_from, signed_by developer name). Browsers cannot read /Applications (Chromium's File System Access blocklist blocks it; see DATA-SOURCES.md), so paste is the v0 path. Client-side matching against the slim index produces the Your Mac card. No upload; say so on the page.
4. **Share**: OG image per card (flat render, shine baked in; Satori limits in SHARE-PIPELINE.md), "Post to X" intent link with prefilled text + URL, "Download PNG". Video loop is a stretch goal.
5. **Deploy** to Vercel.

## Out of scope (don't build yet)
Accounts, claiming, Stripe or any payments, builder submissions, database, Wanted board, Unshipped, milestone automation, MCP connector, non-Mac software, automated tagging.

## Suggested order
**Saturday**
1. Scaffold Next.js (App Router, TypeScript, Tailwind), build with `--webpack`.
2. Pipeline script for 5 apps end to end, check JSON shape and receipts, then run all 50.
3. Card component on a single test page; iterate on materials until it's genuinely beautiful at 390px and desktop.
**Sunday**
4. `/app/[slug]` + receipts + OG image.
5. `/scan` + Your Mac card (test with `research/private/sample-mac-scan-neeraj.json` names).
6. Series 1 grid, share links, deploy, test the share preview on X's card validator equivalent / by posting to a private test.
7. Stretch: 6-second tilt video for Neeraj's launch post.

## Done criteria
- Every number visible on any card traces to a stored `source_url` + `fetched_at`. Spot-check 10 cards by hand against the live sources.
- No figure looks absurd (sanity-check rebuild cost on known apps).
- Cards look great at 390px and 1440px, light and dark; tilt works with mouse and phone gyroscope; flip works.
- OG image renders for every card; X intent opens with correct text + link.
- `/scan` handles Neeraj's real app list (41 third-party apps, expect ~28 Homebrew matches) and unknown apps gracefully.
- Every card shows "claim or remove" (can be a mailto/form for v0).
- No payments, ads, tracking pixels or affiliate links anywhere.
