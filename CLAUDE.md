# Deployership — read this first

Deployership turns what people build into 3D status cards they share on X. Your unshipped ideas, the projects you are building, and the apps you shipped all live in one card system. Every shine level and every dollar figure is earned from public, checkable evidence.

Owner: Neeraj (@nebhron on X, GitHub `neerajbhargav`). The plan started in Aside on 2026-10-30 (first called Unshipped, then Shelflife) and was reset in Claude Code on 2026-10-31. **Scope: everything discussed ships as v1** (Neeraj, 2026-10-31).

## Read in this order
0. `docs/STATUS.md` — where work stopped, newest block first
1. `docs/DECISIONS.md` — what is decided, who decided it, what is still open. Neeraj's own words outrank Aside's suggestions; this file says which is which.
2. `docs/PRODUCT.md` — the lifecycle and every piece of v1
3. `docs/BUILD-PLAN.md` — build order in slices, with done criteria
4. `docs/CARD-SYSTEM.md` — card types, anatomy, tiers, dollar figures, receipts
5. `docs/DATA-SOURCES.md` — verified endpoints, fields, rate limits, gotchas (samples in `research/data/samples/`)
6. `docs/SHARE-PIPELINE.md` and `docs/STACK.md`
7. `research/inspiration/INSPIRATION.md` + `research/inspiration/CARD-LIBRARIES.md` — design references and library licenses
8. `docs/PRECEDENTS.md` — competitors (read the shipped.vc section)
9. `docs/LAUNCH.md` and `docs/RULES-AND-RISKS.md`
10. `research/private/CONVERSATION.md` (gitignored) — the original Aside chat, if you need the "why"

Data already gathered:
- `research/data/series1-candidates.md|json` — 197 small-builder, open-source Mac apps ranked by Homebrew installs (generated 2026-10-31 by `reference/build_series1_candidates.py`; re-run before launch). Series 1 of the collection is picked from these.
- `research/private/sample-mac-scan-neeraj.json` — a real scan of Neeraj's Mac, test data for the Your Mac card.
- `reference/scan_probe.py` — working matcher prototype (app name to Homebrew cask).
- `research/private/unshipped-card-mockup.html` (gitignored: it shows real idea names) — the original Unshipped card mockup. Layout seed for the Unshipped card. Its "22 got code" is wrong: the idea board says 24 (repo 9 + built 8 + deployed 5 + building 2).
- `~/ideas-board` (a separate project, read only) — Neeraj's working pipeline that pulls ideas out of AI chat histories (`scan/extract.py`, `scan/curated.py`). It is the reference for the Unshipped importers.

## Hard rules
- **Never invent a number.** Every figure on a card comes from an API response or a sourced page with a `source_url` and a `fetched_at`, shown on the card back ("receipts"). Estimates are labeled as estimates, with the method one tap away. If data is missing, show nothing rather than guess.
- **Facts, not verdicts.** Say "no release in 18 months", never "dead" or "abandoned".
- **No money flows through this product.** No payments, ads, sponsorships, paid placement, affiliate links, tips through us, or crypto/NFTs. This is a fixed owner constraint. Builders' own sponsor links go straight to them. Opt-in revenue verification (read-only keys) is allowed because no money moves.
- **Ideas are private by default.** An idea card is public only when its owner publishes it, and "hide titles" is one tap. An AI-extracted idea must carry a date and a source chat title, or it is dropped.
- **Unclaimed cards show public data only**, with a visible claim/remove link (a GitHub issue). Honor removals fast.
- **No automated mass @-tagging.** Builder mentions happen by hand, in curated drops.
- **License care.** `simeydotme/pokemon-cards-css` is GPL-3.0; prismo and the prabinpebam guilloche repo have no license. Check `research/inspiration/CARD-LIBRARIES.md` before borrowing effect code.
- **Personal data stays out of the repo.** This repo goes public (MIT). `research/private/` is gitignored. Never commit real user scans, chat exports, ideas, or the owner's personal details.
- **Design bar is the product.** If the card isn't beautiful, nobody shares it. Neeraj's taste: quiet luxury, Japanese minimal; judge polish at phone width (390px); fix a spacing defect class app-wide, not once. Card: **landscape credential**. Brushed-metal engraved for Common to Gold, rainbow holo only for Secret rare, dollar figure printed like currency (guilloche, serial, foil seal). An Unshipped idea card is the same frame in matte, unminted stock; shipping "mints" it into metal.
- **UI copy:** concise, confident, no em dashes, no emojis.

## Environment notes (Neeraj's Mac)
- Node is at `/opt/homebrew/bin` (prefix PATH). `gh` is logged in as `neerajbhargav` (SSH remotes; HTTPS git fails).
- Native SWC/Turbopack binaries can be blocked by macOS policy here: build with `npx next build --webpack`. That is an environment limit, not a project bug.
- **`scc` cannot run on this Mac.** On 2026-10-31 the Homebrew binary was deleted the moment it ran. Compute rebuild cost in CI (GitHub Actions), never locally.
- Deploy: `vercel deploy --prod --yes` (CLI user neerajbhargav). A GitHub push does not auto-deploy unless you connect it.
- Work only inside `~/deployership`. It is its own git repo. Other folders in `~` are unrelated projects.
