# Status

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
