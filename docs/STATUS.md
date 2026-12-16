# Status

## 2026-12-16 Aside session (idea-board sweep)
- **Where it stopped:** the three open calls are set as defaults he can veto (DECISIONS #45 to #48): Series 1 = 24 apps (TaskExplorer dropped), reveals Jan 4 to 15, 2027, removals fail closed in production. `data/series1.json` filled. Committed locally; no push, no deploy.
- **Checks:** `tsc` clean; `npm test` 105 pass, 0 fail, 4 skipped (route tests need `BASE_URL`). `next build` and `test:db` not rerun today (the Mac was overloaded).
- **Publish steps (his):** `gh repo create neerajbhargav/deployership --public --source . --push` (MIT; confirm `research/private/` and `data/raw/` stay ignored first), then `vercel link` and `vercel deploy --prod` on his personal account with the Supabase env vars from `docs/SUPABASE.md`. Buy deployership.com only if he wants it (paid).

## 2026-11-04 15:20 ET — Aside session: names, Unshipped as a project card, dollar figures, homepage
- **Where it stopped:** done and checked, uncommitted. No push, no deploy.
- **Decided (DECISIONS.md #42 to #44):** brand Deployership; the shipped card is the Deployership card; Unshipped is a project in progress, one card per project, plus the AI-chat import to find them (no cause of death, no builder type); Deployership cards get the estimated replacement spend; the homepage leads with a Deployership card. Not changed (Neeraj didn't pick them): organization apps stay in the collection; post-launch features stay visible.
- **Changed:**
  - `lib/unshipped.ts`: the prompt asks only for projects still being worked on and not shipped (stages planning, started, building, built); a live project is turned away ("gets a Deployership card instead"); `cause_of_death` is no longer asked for and is ignored if sent. The recap card, builder types and summary share link are gone. New: `unshippedCard(project)` (days in progress lead, then stage, chats, code), a one-project share link (`v: 2`; title hidden by default; the chat title never travels), `daysInProgress`.
  - `/unshipped`: find your projects, check them, pick one, get its card; `/u` and `/u/og` render one project. Saved projects (`/i/[id]`, `lib/ideas.ts ideaCard`) show the same Unshipped card with interest and any pledge as stats. The CLI and export prompts match.
  - Dollar figure: `lib/proof.ts replacementSpend` = Homebrew installs in 12 months × the year-one list price of the cheapest priced paid alternative, for open-source apps only; receipts link the vendor price page and the AlternativeTo listing; the method states the assumptions (#31). `lib/cards.server.ts` attaches the price from `data/prices.json`.
  - Prices: 18 of the 25 qualifying Series 1 apps have an official price on file (read 2026-11-04 18:58 to 19:07 UTC; raw reads in `research/data/prices-batch-{1,2,3}.json`). No price: caskhub (Brewer X prints a tax-included price only), dbx (Navicat has a free plan), knockknock, iptvnator, vimr, taskexplorer, calendr (each explained in the batch files). Example: Handy, 16,598 installs × HoldSpeak $19 = $315,362.
  - Homepage: hero copy is about the Deployership card; primary button "Browse the collection", then "Make your Mac card"; "Working on something that hasn't shipped? Make an Unshipped card" below. The hero prefers a Gold card by a person that carries a dollar figure (Handy today). The lifecycle section reads "From Unshipped to Deployership".
- **Checks:** `tsc`; `npm test` 109 of 109 with `BASE_URL` (unit + routes, including crafted `/u` links); `npm run test:db` 20 of 20 with `BASE_URL`; `next build --webpack` renders 1,940 pages. Looked at /, /p/handy at 1440 and /unshipped at 390.
- **Calls for Neeraj (in the batch files):** Calendr's Dato ($18) and KnockKnock's App Trust Preview ($2.99) would qualify under a looser reading; Brewer X's tax-included $48.33 was skipped; Duet Display's $35.88 plan works over a cable only; MacVisor needs macOS 27.
- **Next actions (Neeraj):** pick the 24 Series 1 apps; phone test of the new Unshipped prompt; confirm the fail-closed removal call; commit.

## 2026-11-04 13:50 ET — Aside session (picked up from the Claude Code coordinator and lanes A to G)
- **Where it stopped:** all seven lanes are merged in `~/deployership`, uncommitted (Neeraj commits). No push, no deploy. The `~/deployership-lanes/*` worktrees and `lane-*` branches are no longer needed; nothing was deleted.
- **Picked up:** the coordinator (Claude desktop, 2026-11-01 02:07 UTC) had merged lanes A to F (95 tests, 1,938 pages). Lane G (Wanted board, Bounty claimed, market value) was still running in `~/deployership-lanes/wanted` when the app quit; its work was never merged.
- **Changed:**
  - Lane G merged: `app/wanted/` (board, card, OG image, your list, opt-in), `app/api/wanted/`, `lib/wanted*.ts`, `lib/bounty.ts`, `lib/revenue*.ts`, `lib/crypto.ts`, the claim-page Bounty link and market value section, `supabase/migrations/20261031230000_wanted.sql`, `docs/WANTED-RULES.md`, 5 Wanted prices in `data/prices.json`, tests. The opt-in is one line in `app/mac/MacMaker.tsx`.
  - Fixed: every page using `SiteHeader` printed the Deployership wordmark twice (under the site header from `app/chrome.tsx`): /wanted, /ideas, /i, /auth/sign-in, /auth/claim. `SiteHeader` now renders only the page's own links.
  - Fixed: the Wanted card's "linked by its builder" line split into several text nodes, which broke its end-to-end test; it is one string now.
  - Market value stays hidden until `REVENUE_KEY_SECRET` is set (DECISIONS.md #30: after launch). Its e2e assertion checks that it's absent unless `MARKET_VALUE_ON=1`.
  - **Proposed (Neeraj to confirm):** the removed-cards list fails closed in production. On Vercel (or with `REMOVALS_STRICT=1`) an unreadable list throws, so Next keeps the last good page or fails the build instead of republishing a card its builder removed. Locally it still fails open. Test in `tests/claims.test.ts`.
  - **Series 1 alternatives:** the AlternativeTo check finished (read only, one page per app about 18 s apart, no block): **25 of 38 qualify** (`research/data/series1-alternatives.md`). Not listed under their name: CC Switch, CodexBar, Core Location CLI, Snapzy, MiaoYan, Textream, Gõ Nhanh, RepoBar, Atoll, Notchi, Buzz. Candidate page 404: NeoHtop, Netron. Notes flag OpenMTP's list (it includes Avid Pro Tools, a different job).
- **Checks:** `tsc` passes; `npm test` 111 of 111 with `BASE_URL` (unit + route tests); `npm run test:db` 20 of 20 with `BASE_URL` against the local Supabase stack (RLS, Wanted batches, bounty links, market value key storage); `next build --webpack` renders 1,940 pages. Looked at /, /collection, /series/1, /mac, /wanted, /auth/sign-in at 390 and 1440.
- **Environment notes:** the `npx supabase@2.122.0` scripts fail in Aside's npm cache (the CLI binary is missing); the working binary is `~/.npm/_npx/91eb58246759989d/node_modules/@supabase/cli-darwin-arm64/bin/supabase`. The DB tests need `db reset` first (they count from zero).
- **Not checked:** the Unshipped prompt in real ChatGPT, Claude and Gemini history; the gyroscope on a real phone; rebuild-cost and refresh workflows (need the public repo); anything on a hosted Supabase or Vercel.
- **Next actions (Neeraj):** pick the 24 Series 1 apps from the 25 that qualify (then their alternatives' official prices get read); run the phone test of the Unshipped prompt; confirm the fail-closed removal call; commit; buy deployership.com; create the public repo so the workflows can run.

## 2026-10-31 21:30 ET — Max session (Claude Code, lane A): Slice 2 data and evidence
- **Where it stopped:** lane A done, uncommitted (the coordinating session merges and asks Neeraj).
- **Cards:** all 197 Series 1 candidates in `data/cards/` (fetched 2026-11-01 01:xx UTC, 0 failures; raw responses in gitignored `data/raw/`, 34 MB). Tiers: Common 37 (19%), Foil 90 (46%), Holo 51 (26%), Gold 16 (8%), Secret rare 3 (2%), not verified 0. Every homepage answered 200 on this run.
- **New evidence sources in `scripts/refresh.py`:** Mac App Store by bundle ID from the cask (7 found), Sparkle appcast from a release asset or the repo (19), builder `shipped.json` (0; spec in DATA-SOURCES.md §11, self-reported, never changes a tier). `--series1` runs every candidate.
- **Spot check:** 10 cards, every 20th by installs, re-read from live sources by a separate path: 66 of 77 checks matched, all differences explained (`docs/SPOT-CHECK.md`). It led to two fixes: prereleases no longer count as the latest release or toward Gold (FreeCAD's weekly builds; channel casks like `thaw@beta` excepted), and 401/403/429 count as the homepage answering (ActivityWatch's bot protection). Both are readings of the rules for Neeraj to confirm (CARD-SYSTEM.md). Also fixed: `/p/thaw@beta` returned 404 because of the `@`.
- **Workflows:** `.github/workflows/rebuild-cost.yml` (scc v4.1.0, input checks, artifact with run URL + commit SHA) and `refresh.yml` (daily 09:17 UTC, commits changed cards, keeps raw responses as an artifact). actionlint passes; not run (needs the public repo). `refresh.yml` needs an `EVIDENCE_TOKEN` secret: a run is about 1,500 GitHub calls, the default token allows about 1,000 an hour.
- **Decision:** DECISIONS.md #41 (rest of Slice 5 before launch; launch order stays); BUILD-PLAN.md updated.
- **Checks:** 32 unit tests and the route test pass; downloads rule 22 names; `tsc`; `next build --webpack` prerenders 400 pages in 5.4 s.
- **Unverified:** scc's json2 field names (scc can't run on this Mac; the workflow stores the whole result); homepage answers on other days; the three-app history test of the Unshipped prompt.
- **`lib/cards.server.ts`:** same exports (`cardSlugs`, `loadCard`, `today`); `loadCard` now also accepts channel tokens with `@` and URL-encoded names.

## 2026-10-31 20:30 ET — Max session (Claude Code, Slice 0/1 side session): prompt test, Slice 2 started
- **Where it stopped:** Slice 2's core is built, uncommitted (with Slice 1 and both reviews). No push, no deploy.
- **Prompt test (Neeraj: "test it yourself"):**
  - Codex CLI (OpenAI, read-only, no history) answered exactly `{"deployership":"unshipped/v1","history_access":false,"ideas":[]}`; `/unshipped` turns that into the "can't see your past chats" message. The no-history path works with a real model.
  - The Claude CLI hangs when nested in this sandbox (no output in 170 s, three tries), so it was not tested.
  - ChatGPT, Claude and Gemini web, the apps with history: all three show a sign-in page in the in-app browser. Not tested. Needs Neeraj to sign in there, or his OK to use Claude in Chrome.
- **Slice 2 so far:**
  - `scripts/refresh.py <cask…>` writes `data/cards/<cask>.json`: Homebrew installs 30/90/365d, GitHub repo, releases (app-file downloads via `reference/downloads.py`), maker, and a homepage check. Every fact has `source_url`, `field`, `fetched_at`. Fetched: handy, stats, maccy, codexbar.
  - `lib/evidence.ts` (`tierOf`, DECISIONS.md #40, with what each step verified) and `lib/proof.ts` (evidence to card + receipts). Tiers on 2026-11-01: Handy Gold, Stats Secret rare, Maccy Holo, CodexBar per the same rules.
  - `/p/[slug]`: card, "What this card verifies", claim/remove link, receipts as clickable source links with read dates. `/p/[slug].md` (plain text), `/badge/[slug].svg` (README badge), and a flat share image per card in its finish.
  - Fixes found on the way: Gold now counts the 12 complete months before the current one (the current month made Handy drop to Holo at midnight UTC on Nov 1); a release count read only in part shows as "100+"; tier names moved out of the client card module (server routes got a placeholder).
  - Tests: 29 unit tests pass plus the route test (21 of 21 against a production build); downloads rule 22 names; `tsc` and `next build --webpack` pass.
- **Not done in Slice 2:** rebuild cost in GitHub Actions (needs the GitHub repo; workflow not written, untested asset names); App Store, Sparkle and `shipped.json` sources; Series 1 picks (the AlternativeTo retry runs 2026-11-01 10:00 ET); the 10-card hand spot-check.
- **Next action:** the history test in the three apps (Neeraj's choice of browser), commit, then the rest of Slice 2.

## 2026-10-31 19:53 ET — Max session (Claude Code, Slice 0/1 side session): review 2
- **Where it stopped:** P1, P2 and P3 done, uncommitted (with Slice 1 and the review-1 fixes). **The prompt changed** (it now asks for `has_code`), so Neeraj's phone test should run on this version.
- **P1 (code):**
  - Privacy: titles hidden by default; before sharing, a panel lists exactly what the link carries (counts, builder type, top cause, comeback chat count and first date, the title only if shown, the card date) and says it is encoded, not encrypted. Copy no longer claims "only the numbers" or "nothing leaves your browser".
  - Hostile input: every mapping uses `Object.hasOwn` or an exact list; invalid stages and causes drop the idea with a reason. `__proto__`, `constructor`, `toString` and `hasOwnProperty` links now get a 400 from `/u/og` and the "link doesn't work" page from `/u`, checked against dev and production builds.
  - Provenance: Unshipped cards read "Self-reported" in the corner, on the share image and in every receipt; the microtext says it too. They stay on unminted stock with no verified tier.
  - Import: real calendar dates only (Feb 31 dropped); `has_code` is separate from stage, and "got code" counts only `has_code: true`; replies must carry `"deployership": "unshipped/v1"` and `history_access`; a "Check the ideas" step lets users edit title, stage, code, cause and chats, or remove an idea.
  - Tests: 22 unit tests pass (`npm test`), plus the route test with `BASE_URL` (21 of 21 in that file). Real idea board still 34 / 24 / 5.
- **P2 (docs + fixture):** "Estimated replacement spend" replaces "value given away" with its assumptions and no "at least"; rebuild cost is one labeled estimate (±25% range removed from docs and the Handy fixture); market valuation is a revenue-based scenario unless expenses come with provenance; downloads receipt adds "not unique users"; proof-page receipts are clickable links with the original `fetched_at`. DECISIONS.md #31 to #35.
- **P3 (docs):** CARD-SYSTEM.md has a proposed tier table (maintenance, adoption and openness kept apart; no release cadence; what each finish verifies), NOT decided. On the 197 candidates: Common 6%, Foil 71%, Holo 15%, Gold 5%, Secret 3%. Validation is "interest", with problem, workaround, testing and beta fields; dedupe and anti-abuse before aggregates; no "should build" claims (#36). No "safe" verdicts (#39; PRODUCT.md piece 9 fixed). Privacy and import rules recorded as #37 and #38.
- **Decided 19:54 (DECISIONS.md #40):** tiers keep the current table with Holo rule (a), counting corrected release downloads; the review-2 tier proposal is not adopted (kept in CARD-SYSTEM.md for reference).
- **Next action:** Neeraj runs the phone test on the new prompt; then commit.

## 2026-10-31 19:45 ET — Max session (Claude Code, Slice 0/1 side session): review fixes
- **Where it stopped:** four review items done, uncommitted (with Slice 1). Neeraj's phone test of the prompt is still pending.
- **Downloads bug fixed:** `reference/downloads.py` counts installers (.dmg .pkg .exe .msi .deb .rpm .AppImage) plus the file type the cask installs. It never counts updater manifests, signatures, checksums, `.blockmap`, `.delta`, dSYM debug symbols, or archives the cask doesn't install. `reference/test_downloads.py` checks 22 real asset names (Handy, Maccy, CodexBar, Stats). The script now also records `oldest_release_seen` and `release_months_12` for the tier rules. `series1-candidates.*` regenerated (350 rows, 197 picks, all repos found).
  - Handy 1,523,624 (was 6,224,046 all-asset); Maccy 2,861,437 (unchanged, the cask's `.app.zip`); Stats 12,441,893 (latest 100 releases, unchanged); CodexBar 1,960,149 (was 2,135,772: dSYM, checksums, Linux CLI out).
  - Card label "Release downloads"; receipt "installers only; may include auto-updates". Fixtures, DATA-SOURCES.md §3 and CARD-SYSTEM.md examples updated.
- **Holo decision for Neeraj** (`reference/tier_split.py`, 197 candidates, Common assumed for all because the homepage check isn't run): (a) corrected downloads: Common 13%, Foil 48%, Holo 27%, Gold 11%, Secret 2%. (b) installs only: Common 13%, Foil 65%, Holo 13%, Gold 7%, Secret 2%. Target pyramid 45/30/15/8/2. Threshold unchanged.
- **$1.69M guard:** RULES-AND-RISKS.md rule plus a fixture comment: never in an OG image, share link or posted screenshot.
- **Launch scope:** DECISIONS.md #29 (launch-critical: Slices 0, 1, 2, share, Your Mac card; Slices 3, 4, 6 after launch) and #30 (Stripe market value after launch); #2 and #23 marked "amended by". BUILD-PLAN.md has a "Launch scope" table and a status on each slice heading. The rest of Slice 5 is marked "not decided". LAUNCH.md notes the January wave needs Slice 4 (and so Slice 3) by mid-December.
- **Domain:** Aside's unverified Porkbun prices added to Owner actions.
- **Next action:** Neeraj picks Holo rule (a) or (b), confirms the rest of Slice 5, runs the phone test; then commit.

## 2026-10-31 19:36 ET — Max session (Claude Code, Slice 0/1 side session)
- **Where it stopped:** Slice 1 (the Unshipped card) is built and checked, uncommitted. Slice 0 is committed (`4d08c0a`, `510083a`, `39bd04c`). No push, no deploy.
- **Changed:**
  - `lib/unshipped.ts`: the import prompt, the validator (`parseImport`), the card summary (`summarize`), the builder-type rules, the share link (`encodeShare` / `decodeShare`) and `unshippedCard`. Pure, runs in the browser.
  - `/unshipped`: copy the prompt, paste the reply, get the card. Hide titles, Share on X (intent link), Download PNG, Copy link.
  - `/u?c=…`: the shared card page, with OG and Twitter meta. `/u/og?c=…`: the flat 1200×630 PNG (next/og, OFL fonts in `assets/fonts/`). The same PNG is the download.
  - `Card` gained a facts row (keep coming back to, top cause of death, builder type). On these cards the seal takes the bottom-right corner.
- **Rules built in:** ideas without a valid date (YYYY-MM-DD, not in the future, not before 2022-11-30) or a source chat title are dropped and listed with the reason. Bad JSON names the line, column and what was expected (its own locator, because Safari's error has no position). An assistant that answers with the prompt's no-history reply gets a specific message, never an empty card. The share link carries only counts, the comeback chat count, the top cause and (unless hidden) the comeback title; chat titles never leave the browser. The link is re-validated on the server.
- **Builder type rules (accepted 19:38 as DECISIONS.md #26; seal corner #27, date floor #28):** under 5 ideas = Lurker; live/ideas ≥ 30% or live/got-code ≥ 50% = Finisher; got-code/ideas < 25% = Architect; got-code/ideas ≥ 50% and live/got-code < 35% = Repo Collector; top cause newer idea or already built = Pivoter; else Serial Starter.
- **Checked:** 17 `node --test` tests pass, `tsc` and `next build --webpack` pass, `next start` serves `/unshipped`, `/u` and `/u/og`. Headless Chrome at 390 and 1440: no horizontal scroll, bad JSON and no-history messages, hide titles keeps the title out of the link, PNG download returns `image/png`. Neeraj's real idea board (`~/ideas-board`, converted into gitignored `research/private/neeraj-unshipped-import.json`) gives 34 ideas, 24 got code, 5 live, The Repo Collector, nothing dropped.
- **Not checked:** the prompt in real ChatGPT, Claude and Gemini apps. Whether each can search past chats is unverified. Neeraj runs it on his phone in all three and pastes each reply into `/unshipped`.
- **Next action:** Neeraj's phone test of the prompt; then Slice 2 (evidence pipeline and the Deployership card from public data).

## 2026-10-31 18:58 ET — Max session (Claude Code, Slice 0 side session)
- **Where it stopped:** Slice 0 card component built and checked. Nothing committed (Neeraj commits). No GitHub repo, no push, no deploy.
- **Changed:**
  - Next.js 16.4.3 (App Router, webpack), React 19.3.1, TypeScript 5.9.3, Tailwind 4.3.3. `npm run dev` runs `next dev --webpack`; `npm test` runs `node --test`.
  - `components/Card.tsx` + `components/card.css`: landscape credential (ISO ratio), flip to a receipts back, pointer tilt + gyroscope (`MotionPermission` shows the iOS button on touch devices only), light sweep, brushed metal and guilloche rosette seeded from `sha256(slug)` (`lib/seed.ts`, synchronous so the card renders server-side), currency-style figure with serial and foil seal, tiers Common/Foil/Holo/Gold, Secret rare (rainbow holo masked to the rosette and the figure), matte unminted stock.
  - `app/page.tsx` test page: Handy hero, all five finishes, Stats (no dollar figure), the Unshipped card on unminted stock.
  - `lib/fixtures.ts`: every number has a receipt pointing at a file in this repo (`series1-candidates.json`, `DATA-SOURCES.md`, `BUILD-PLAN.md`, `CLAUDE.md`).
- **Checked:** `npx tsc --noEmit` and `npx next build --webpack` pass; `node --test` passes (sha256 matches node:crypto). The prerendered HTML holds the full static card. Over Chrome DevTools: mouse hover changes the tilt, the flip turns to the back, and `prefers-reduced-motion` keeps the still angle under the pointer. Looked at 390px and 1440px, light and dark.
- **Not checked:** the gyroscope on a real phone (iOS permission flow, Android). Headless Chrome under phone emulation rasterizes the tilted card soft; the in-app (GPU) browser renders it crisp. Check on a real phone.
- **Design calls to confirm:**
  - Handy's figure is the illustrative $1.69M rebuild cost from DATA-SOURCES.md (a Python line count, not scc), labeled "estimate" with a ±25% range. No value-given-away price exists yet.
  - Stats has no dollar figure, so its band prints its 145,470 installs without a "$". Replace with "show nothing" if the band should stay empty.
  - The stamp reads "On GitHub since <repo created year>" because no first-release year is on file. The spec wants "Deploying since <first release year>"; Slice 2 has the data.
  - The medallion is an engraved monogram (no app icons in the repo yet).
  - The tier on each fixture is a material preview, not computed. Slice 2 computes it.
- **Legibility fix (19:20, Neeraj: "Send the fixes"):** every card figure now uses Bodoni at optical size 11 (stat values at weight 600), so at 40% scale "145,470" no longer reads "115.170" and "34" no longer reads "31". Front labels have a 9 to 10px floor at 390px. To fit, Stats' front dropped "GitHub stars" (3 stats). The back face and microtext keep their small sizes.
- **Next action:** Slice 1, the Unshipped card (BUILD-PLAN.md): import prompt, JSON schema + validator, cause of death, builder type, hide titles, OG image and PNG download. It reuses `Card` with `tier="unminted"`.

## 2026-10-31 18:40 ET — Max session (Claude Code, "Unshipped project brainstorming")
- **Where it stopped:** planning done, no app code. Brand is Deployership. Scope: everything discussed ships as v1.
- **Changed today:** folder moved from `~/shelflife` to `~/deployership` and made its own git repo (`main`, no commits yet). Docs rewritten to the v1 plan: DECISIONS, PRODUCT, BUILD-PLAN (replaces the weekend plan, archived in `docs/archive/`), CARD-SYSTEM, LAUNCH, RULES-AND-RISKS, STACK. The planning chat moved to `research/private/` (gitignored) because it holds personal details.
- **Facts checked today:** deployership.com/.dev/.app/.cards unregistered (RDAP 404, Verisign "No match"). OpenAlternative lists 4 of the 38 Series 1 candidates. `scc` is deleted by this Mac's security policy on launch.
- **Decided at 18:36:** Neeraj accepted all recommended defaults (DECISIONS.md #17–#24): launch Tue Dec 1; value given away, else rebuild cost in CI; idea side = Unshipped; GitHub + email sign-in; both validation signals; resurrect = copyable prompt; market value built last; no Raycast/Mac app. No decisions remain open.
- **Owner actions (Neeraj):** buy deployership.com; check @deployership on X; pick the 24 Series 1 apps once `research/data/series1-alternatives.md` lands (the 10-31 check stopped on a Cloudflare rate limit after 1 of 38; the scheduled task `deployership-alternativeto-retry` retries slowly on 2026-11-01 at 10:00 ET).
- **Next action:** start Slice 0 (BUILD-PLAN.md) in a Claude Code session opened in `~/deployership`.
