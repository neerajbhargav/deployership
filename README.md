# Deployership

3D status cards for what you build: your unshipped ideas, what you are building, and what you shipped. Every shine level and dollar figure is earned from public evidence.

**Status:** Slice 0 (the card component) is built; see `docs/STATUS.md`. Scope: everything discussed ships as v1.

Run it: `npm install`, then `npm run dev` (webpack). Build: `npx next build --webpack`. Tests: `npm test`.

Start with `CLAUDE.md`. It lists the read order and the hard rules.

```
CLAUDE.md                 project brief + rules for Claude Code
docs/                     decisions, product, build plan, card system, data sources,
                          share pipeline, stack, precedents, launch, rules and risks
research/inspiration/     23 design reference screenshots + INSPIRATION.md + CARD-LIBRARIES.md
research/precedents/      18 competitor/precedent screenshots (analysis in docs/PRECEDENTS.md)
research/data/            Series 1 candidates (197 apps) + 12 trimmed real API samples
research/private/         gitignored: the original planning chat, Neeraj's own Mac scans
reference/                scan probe + candidate builder scripts, the original Unshipped card mockup
```
