# Build plan: v1

Goal: everything in PRODUCT.md, live by launch day, **Tue Dec 1, 2026** (DECISIONS.md #17). Build in slices. Each slice deploys and works on its own, so a late slice slips without blocking launch.

## Slice 0: foundation (weekend of Oct 31 to Nov 1)
- Create the public GitHub repo **`neerajbhargav/deployership`**, MIT (after the private-content check in RULES-AND-RISKS.md). Scaffold Next.js 16 (App Router, TypeScript, Tailwind) and build with `--webpack`.
- **Card component** on one test page: landscape credential, front/back flip, pointer tilt + gyroscope, light sweep, metal material seeded from `sha256(slug)`, guilloche $ band, tier variants, Secret rare holo, and the matte unminted variant for idea cards.
- Done: the card is beautiful at 390px and 1440px, in light and dark; tilt works with a mouse and a phone gyroscope (iOS permission button); `prefers-reduced-motion` shows a still angle.

## Slice 1: the Unshipped card (no backend)
- The import prompt + a JSON schema + a validator. Drop any idea without a date and a source chat title.
- The Unshipped card: pipeline bar, the one you keep coming back to, cause of death (fixed list), builder type (fixed set of about 6), one-tap hide titles.
- Share: OG image (flat render), Share on X intent, PNG download.
- Done: Neeraj's real numbers render correctly (34 ideas, 24 got code, 5 live). Prompt tested in ChatGPT, Claude and Gemini on a phone. Bad JSON gives a clear error.

## Slice 2: the Deployership card from public data
- Evidence pipeline (script, output as JSON): GitHub repo + releases + languages, live-URL check, Homebrew cask + analytics (30/90/365d), App Store lookup, Sparkle feed, `shipped.json`. Every value stored with `source_url` and `fetched_at`.
- Tier rules and dollar figures (CARD-SYSTEM.md). Rebuild cost runs `scc` in a **GitHub Actions** job (it can't run on this Mac); the run log URL + SHA is the receipt.
- Proof page `/p/[slug]` (Supabase-ticket layout, TrustMRR proof pattern), `/p/[slug].md`, README badge `/badge/[slug].svg`.
- **Series 1:** Claude looks up AlternativeTo for the 38 qualifying candidates; Neeraj picks 24; precompute their cards.
- Done: spot-check 10 cards by hand against live sources; no figure looks absurd; every card shows "claim or remove" (GitHub issue link).

## Slice 3: accounts and storage
- Supabase (Postgres + Storage + Auth): GitHub OAuth + email magic link. RLS on every table from day one.
- Save ideas (the tracker), publish an idea card, claim a shipped card (GitHub login must own the repo or the cask's GitHub org), remove a card.
- Done: a non-GitHub user can save and publish an idea; a builder can claim and remove; no table is readable without its RLS policy.

## Slice 4: validation and building
- "I'd use this" votes; demand counts on idea cards.
- Pledges with deadlines; the shipped-or-not card on the deadline; "resurrect" (copyable build brief + starter prompt).
- Done: a pledge due in 1 minute produces the right card; votes are one per account.

## Slice 5: collection and regular users
- Collection pages, shelves, Series 1 reveal schedule, builder cards, milestone cards (daily refresh job; cards gain or lose shine), plain-English app pages.
- Your Mac card: tap-to-pick grid of the top ~300 casks (phone) and `system_profiler` paste (desktop), matched in the browser; no raw dump uploaded.
- Wanted board from opt-in, anonymous scan aggregates.
- Done: Neeraj's real Mac list (41 third-party apps; expect ~28 Homebrew matches) works; unknown apps degrade gracefully.

## Slice 6: importers and extras
- ChatGPT and Claude export parsers (in the browser).
- `npx deployership` (port of `~/ideas-board/scan/extract.py`).
- Embeds (iframe), MCP connector, automated tilt video (Playwright frames + ffmpeg).
- Market value: opt-in Stripe restricted read-only key, encrypted at rest, deletable.

## Launch prep (week of Nov 23)
- Preview 5 builders (Neeraj DMs private links by hand).
- Re-run `reference/build_series1_candidates.py`; refresh all evidence.
- Paste card URLs into the X composer and LinkedIn Post Inspector to check previews.
- Screen-record the live card for the launch post if the automated video isn't done.

## Not in v1
Raycast extension and a signed Mac app (Apple Developer fee, store review). Anything that moves money.

## Every slice
- Typecheck `npx tsc --noEmit`; build `npx next build --webpack`; unit-test the matching and tier logic against `research/data/samples/`.
- No payments, ads, tracking pixels or affiliate links anywhere.
