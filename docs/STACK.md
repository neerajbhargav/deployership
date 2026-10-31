# Deployership: stack

Keep this lean. Everything below matches tooling already working on Neeraj's Mac (checked 2026-10-30) and his SPLITTER deploy setup.

## Environment facts (this Mac)

- Node **v26.10.0** at `/opt/homebrew/bin/node`. It may not be on PATH in agent shells, so prefix with `export PATH="/opt/homebrew/bin:$PATH"`.
- Also in `/opt/homebrew/bin`: `npm`, `npx`, `bun`, `gh` (logged in as `neerajbhargav`, SSH remotes), **`vercel`** (CLI user `neerajbhargav`), **`ffmpeg`**.
- SPLITTER (`~/splitter`) runs **Next 16.4.x, React 19.3, TypeScript 5.9, @supabase/supabase-js 2.117, @supabase/ssr 0.12**. Copy those versions so nothing new has to be debugged.
- **Native-binary gotcha:** unsigned native binaries get killed on this Mac. That covers Next's SWC/Turbopack and rolldown/Vite 8. Build with **`npx next build --webpack`**.
- **`scc` is deleted on launch** (observed 2026-10-31: the Homebrew binary vanished the moment it ran). Run it only in GitHub Actions.
- Deploy (same as SPLITTER): `npx next build --webpack && vercel deploy --prod --yes`. A GitHub push does **not** auto-deploy.

## v1 stack

| Layer | Choice | Why |
|---|---|---|
| App | **Next.js 16 App Router + TypeScript** on Vercel | Same as SPLITTER. `next/og` is built in. |
| Styling | Tailwind (match SPLITTER) + hand-written CSS for the card materials | Foil and metal need blend modes and custom properties |
| Card component | Hand-built CSS 3D, pointer + gyroscope | No three.js needed |
| Database, auth, files | **Supabase**: Postgres with RLS, Auth (GitHub OAuth + email magic link), Storage for minted PNG/MP4 | Re-use SPLITTER's `@supabase/ssr` pattern |
| Precomputed data | `data/cask-index.json` (cut-down Homebrew table), `data/cards/*.json` (Series 1) in the repo | Static where the data is public and slow-moving |
| Matching | Pure TS module: parse pasted `ls` / `system_profiler` text, match against cask-index | Runs in the browser; easy to unit test |
| Unshipped import | JSON schema + validator (pasted AI output); export parsers in the browser | No chat data reaches the server |
| Evidence refresh | `scripts/refresh.ts`, daily via GitHub Actions: cask.json + analytics, GitHub/iTunes for known apps; writes JSON or upserts to Supabase | Keeps API keys and rate limits off the request path; cards gain or lose shine on their own |
| Rebuild cost | GitHub Actions job: `clone --depth 1` → `scc --format json2 --no-min-gen` → store result + run URL | `scc` can't run locally; the public run log is the receipt |
| Mint script | `scripts/mint.ts`: Playwright still per card + 180-frame capture + ffmpeg → MP4 | Launch assets |
| Share preview | `opengraph-image.tsx` per route using `ImageResponse` | Dynamic OG |
| CLI | `npx deployership` (Node port of `~/ideas-board/scan/extract.py`) | Developer path, local history, user's own `claude -p` |
| MCP | A read-only MCP endpoint over the collection | Assistants recommend verified-alive tools |
| Market value | Stripe restricted read-only key, encrypted at rest | Opt-in; built last |
| Secrets | `GITHUB_TOKEN` (fine-grained, public read-only), Supabase keys in `.env.local` + Vercel env | 5,000/hr vs 60/hr; authorized 304s are free |
| Analytics | Vercel Web Analytics (cookieless page views) | No tracking pixels |

**Not in v1:** a Raycast extension or a signed native Mac app.

## Suggested repo layout

```
deployership/
  app/
    page.tsx                  # landing: make your Unshipped card
    unshipped/page.tsx        # paste AI output / upload export → Unshipped card
    p/[slug]/page.tsx         # Deployership card + proof page (+ opengraph-image.tsx, .md route)
    i/[id]/page.tsx           # public idea card / pitch page
    mac/page.tsx              # Your Mac card (tap-pick + paste)
    collection/ wanted/ badge/[slug]/route.ts
  components/Card.tsx         # one frame, stage + tier variants
  lib/match.ts                # pure matching (unit-tested against research/data/samples)
  lib/evidence.ts             # tier rules, dollar-figure math
  lib/unshipped.ts            # import schema + validator
  data/cask-index.json  data/cards/*.json
  scripts/refresh.ts  scripts/mint.ts
  cli/                        # npx deployership
  .github/workflows/          # refresh + scc jobs
  docs/  research/            # this handoff (keep)
```

## Testing

- Unit-test `lib/match.ts` against a neutral, committed `system_profiler` fixture (same JSON shape as the gitignored `research/private/system-profiler-applications.trimmed.json`) and the cask catalog sample. Cover: duplicate app names (`firefox.app`), `{target}` artifacts, App Store apps with no cask, renamed apps.
- Unit-test `lib/unshipped.ts` with good, partial and hallucinated-looking JSON (missing dates or chat titles must be dropped).
- Unit-test tier rules and dollar math on fixed fixtures.
- Typecheck with `npx tsc --noEmit`. Build with `npx next build --webpack`.
- Before launch, paste card URLs into the X composer and LinkedIn Post Inspector to check the previews.
