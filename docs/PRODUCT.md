# Product: Deployership

## One line
Deployership turns what you build into status cards people share, from the ideas you never shipped to the apps you did, with every shine level and dollar figure earned from public evidence.

## Why this, why now (research summary; sources in PRECEDENTS.md)
- **The goal is a lot of users from X, starting from a small account.** So the card has to be the post, and making one has to take seconds.
- **There are more builders than ever and little credibility.** Lovable reports 70M+ projects created (Sep 2026). SaaSHub data shows median product lifespan falling from about 4 years to about 1.5 in 2026. The Atlantic (Oct 28 2026): vibe coders are clogging the App Store and "No one is really using them."
- **Most ideas never ship.** Neeraj's own idea board: 34 ideas from about 2,668 prompts across 8 apps; 24 got code; 5 are live.
- **Verification is what breaks out.** TrustMRR (verified revenue) was built in about a day and reached 200K visitors a month. Proof was the product.
- **Profiles die without metabolism.** Polywork, Read.cv and Bento shut down. The lifecycle keeps minting new cards (an idea ships, a pledge comes due, a milestone is hit), so there is always a new reason to post.
- **Shiny alone is a gimmick.** GitFC (GitHub stats as holo cards) shows 413 developers. Cards need evidence a stranger cares about.

## Who it is for
1. **Anyone who builds with AI, including non-coders** ("GitHub for normies"): find the projects you are working on in your AI chats, track them, and share an Unshipped card for one.
2. **Builders who ship:** a Deployership card is a credential for X, a README, LinkedIn, a resume or a pitch.
3. **Developers looking for what to build:** idea interest and Wanted cards show what people say and what they already pay for; the developer decides. Open source is rewarded.
4. **Regular users:** the collection, weekly drops, and the Your Mac card.

## The lifecycle
| Stage | What happens | Card | Evidence |
|---|---|---|---|
| **Unshipped** | A project you are working on that has not shipped yet, found in your AI chats or added by hand | Unshipped card (one per project, matte stock): days in progress, stage, chats, code yes/no; on the board also interest and a pledge. No cause of death, no builder type (DECISIONS.md #42, #43) | Self-reported. Each project needs a date and a source chat title. The export file or local history is the "accurate mode". |
| **Validated** | Others say they'd use it (interest, not demand) | The idea card shows "N people are interested"; Wanted cards | Votes by signed-in users, with their problem, workaround, willingness to test and beta sign-up; anonymous, opt-in, deduplicated scan aggregates |
| **Building** | Pledge a ship date; "resurrect" gives a build brief | Pledge card, then a shipped-or-not card on the deadline | A linked repo's activity |
| **Shipped** | Verified live and used | **Deployership card:** tier, dollar figure, proof stats, receipts, QR to the proof page | GitHub repo and releases, live URL, Homebrew, App Store, Sparkle, `shipped.json` |
| **Collection** | Shipped, open-source apps join the public collection | Series drops, builder cards, milestone cards, Your Mac card | Same as Shipped |

## The pieces (all in v1)
1. **Unshipped import**
   - (a) One prompt the user pastes into ChatGPT, Claude or Gemini. It returns a fixed JSON block, which they paste back. Works on a phone, costs us nothing, and no chat data touches our servers.
   - (b) ChatGPT or Claude data export, parsed in the browser ("accurate mode").
   - (c) `npx deployership`: reads Claude Code, Codex and Cursor history locally (port of `~/ideas-board/scan/extract.py`) and groups prompts through the user's own `claude -p` or `codex exec`.
2. **Idea tracker:** your ideas on a board with stages (the `~/ideas-board` model, multi-user). Private by default.
3. **Pitch page:** every idea or project page doubles as a one-page pitch (problem, demand, proof, status). Share it as an image or a link.
4. **Validation:** "I'd use this" on public idea cards, counted as interest, with optional answers: the problem, the current workaround, willingness to test, and a beta sign-up. A **Wanted board** built from opt-in Mac scans: the paid apps people run (observed, kept apart from hand-picked apps), times their price, as estimated spend on that app. Dedupe and anti-abuse rules come before any aggregate. It never claims a developer should build something. Aim it at big-company subscription software, not $9 indie apps.
5. **Building:** pledges with a deadline; "resurrect" gives a copyable build brief and a starter prompt for Claude Code or Lovable.
6. **Deployership card and proof page,** with receipts. Builders claim cards through GitHub ownership.
7. **Dollar figures:** estimated replacement spend, rebuild cost, and a market valuation scenario (opt-in, after launch). Each stays visibly distinct; rules are in CARD-SYSTEM.md.
8. **Open-source rewards:** Secret rare needs public code. Estimated replacement spend counts only free or open-source apps. A "Bounty claimed" milestone card is minted when a Wanted card gets built in the open.
9. **Collection:** shelves, Series drops (Series 1 = 24 solo makers), builder cards, milestone cards, plain-English app pages ("is it maintained, who makes it and where its code lives, how to install it"; never a "safe" verdict), and a `.md` version of each page for AI agents.
10. **Your Mac card:** a tap-to-pick icon grid on a phone, or paste `system_profiler` output on a desktop. "Your Mac runs $X of free software built by N indie builders", plus a "thank them" list that links to each builder's own sponsor page.
11. **Share:** OG image, Share on X, PNG download, tilt video, README badge, embed.
12. **AI connector:** an MCP endpoint so Claude and ChatGPT can recommend tools that are verified alive.

## What makes it different
- vs directories (macapp.supply, TryMacApps, awesomemac.dev): proof, ranked by evidence, never paid placement; plus the idea side.
- vs idea trackers (shipped.tools, Shiplog): ideas come in from your AI chats in seconds, and an idea "mints" into a verified card when it ships.
- vs GitFC-style cards: every number has a receipt; rarity can't be bought or self-reported.
- vs TrustMRR: it verifies that software is alive and used, not only revenue, and it is free.
- vs shipped.vc (closest on evidence): theirs is a gated members club; ours is public, celebratory, and covers ideas and regular users too.

## Why Neeraj
Checking whether something is real is already his thing: evals, freshness checks against official sources, sample sizes on every public number. His idea board is the working seed of the Unshipped import. He is a Mac user building in public on X.
