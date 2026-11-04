# Deployership

3D status cards for what you build: your unshipped ideas, what you are building, and what you shipped. Every shine level and dollar figure is earned from public evidence.

**Status:** Slice 0 (the card component) is built; see `docs/STATUS.md`. Scope: everything discussed ships as v1.

Run it: `npm install`, then `npm run dev` (webpack). Build: `npx next build --webpack`. Tests: `npm test` (add `BASE_URL=http://localhost:3107` to also hit the share routes) and `python3 reference/test_downloads.py`. Card evidence: `python3 scripts/refresh.py handy stats`, or `--series1` for all 197 candidates (needs `gh` logged in; about 25 minutes, because the App Store lookup allows about 20 calls a minute). Raw responses land in `data/raw/` (gitignored). Workflows in `.github/workflows/` run the daily refresh and the scc rebuild cost once the repo is on GitHub.

Start with `CLAUDE.md`. It lists the read order and the hard rules.

```
CLAUDE.md                 project brief + rules for Claude Code
docs/                     decisions, product, build plan, card system, data sources,
                          share pipeline, stack, precedents, launch, rules and risks
research/inspiration/     23 design reference screenshots + INSPIRATION.md + CARD-LIBRARIES.md
research/precedents/      18 competitor/precedent screenshots (analysis in docs/PRECEDENTS.md)
research/data/            Series 1 candidates (197 apps) + 11 trimmed real API samples
research/private/         gitignored: the original planning chat, Neeraj's own Mac scans, the Unshipped mockup
reference/                scan probe + candidate builder scripts
```
