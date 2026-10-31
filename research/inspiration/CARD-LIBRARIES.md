# Card libraries and techniques (license-checked)

License, stars and last push for each library were pulled from the GitHub REST API (`api.github.com/repos/OWNER/REPO`) on **Oct 30, 2026**. Re-check before installing.

**License rule:** Deployership is MIT (decided 2026-10-31). **Copying GPL code** (simeydotme/pokemon-cards-css, pokemon-cards-151, id3vi5er/pattern-generator) **would force the whole project to be GPL.** Read those for technique only and write the code fresh. MIT and MPL-2.0 dependencies are fine.

| Library | Repo | License (API) | Stars | Last push | Framework | Gyroscope / touch | Recommendation |
|---|---|---|---|---|---|---|---|
| Pokemon Cards CSS | https://github.com/simeydotme/pokemon-cards-css | **GPL-3.0** | 8,338 | 2025-12-15 | Svelte + CSS | Yes (demo reacts to device orientation) | **Reference only. Do not copy.** Best documentation of the holo layer stack (shine + glare + blend modes + CSS vars). |
| Pokemon Cards 151 | https://github.com/simeydotme/pokemon-cards-151 | **GPL-3.0** | 64 | 2026-02-16 | Svelte + CSS | Yes | Reference only. Look here for the masked-foil technique. |
| hover-tilt | https://github.com/simeydotme/hover-tilt | MIT | 167 | 2026-06-15 | Svelte + Web Component (usable in React) | Pointer; check gyro in docs (https://hover-tilt.simey.me) | **Good option.** Same author's tilt, glare and mask, under a permissive license. |
| cards-css | https://github.com/kongyo2/cards-css | MIT | 11 | 2026-07-01 | Vanilla, framework-agnostic (`createHoloCard`) | **Yes**, pointer and gyroscope (per README) | **Use for the Secret rare foil** (`holo`, `aurora`, `gold`). Low stars, so vendor it rather than depend on it. Demo: https://kongyo2.github.io/cards-css/ |
| prismo | https://github.com/Tmauc/prismo | **None detected** by the API (no LICENSE file); `packages/react/package.json` declares `"license": "MIT"` | 0 | 2026-04-03 | React (`@prismojs/react`) | Pointer (README says CSS-only, rAF-throttled) | **Skip.** License is unverified and the project is unproven. Borrow the `rarity` prop API idea only. Docs: https://prismo-docs.vercel.app/ |
| react-parallax-tilt | https://github.com/mkosir/react-parallax-tilt | MIT | 1,084 | 2026-10-22 | React | **Yes** (`gyroscope` prop), touch | **Default choice for card tilt in React/Next.** Zero dependencies, maintained, built-in glare. Layer custom metal and foil divs inside. |
| Atropos | https://github.com/nolimits4web/atropos | MIT | 3,614 | 2026-10-06 | Vanilla, React, Vue, Svelte, Web Component | Touch-friendly (its main selling point) | Good for **multi-layer depth** on the landing hero card (`data-atropos-offset`). |
| vanilla-tilt.js | https://github.com/micku7zu/vanilla-tilt.js | MIT | 4,011 | **2024-03-01** (stale) | Vanilla | Yes (`gyroscope` option) | Works, but unmaintained for over 2.5 years. Prefer react-parallax-tilt. |
| React Three Fiber | https://github.com/pmndrs/react-three-fiber | MIT | 33,376 | 2026-10-21 | React + three.js | N/A (3D scene) | Only for a Vercel-style physical card or lanyard reveal moment. Not for grids. |
| drei | https://github.com/pmndrs/drei | MIT | 10,083 | 2026-10-21 | R3F helpers | — | `MeshTransmissionMaterial`, `Environment`, `useTexture`, `RenderTexture` (renders a DOM-like card face onto a 3D card). Used in the Vercel badge. |
| react-three-rapier | https://github.com/pmndrs/react-three-rapier | MIT | 1,521 | 2026-10-12 | R3F physics | — | Rope joints for the lanyard drop (Vercel blog). Post-MVP. |
| Satori (OG images) | https://github.com/vercel/satori | MPL-2.0 | 14,147 | 2026-10-23 | JSX to SVG (used by `@vercel/og` / `next/og`) | N/A (static) | **Use for the static share PNG.** See the limits below. |
| Guilloche generator (prabinpebam) | https://github.com/prabinpebam/guilloche | **None** (no license, all rights reserved) | 11 | 2025-02-08 | Vanilla canvas | — | **Do not copy code.** Use the public hypotrochoid math (below). Demo: https://prabinpebam.github.io/guilloche/ |
| Guilloche pattern-generator (id3vi5er) | https://github.com/id3vi5er/pattern-generator | **GPL-2.0** | 0 | 2026-05-26 | Vanilla, SVG path output | — | Reference only (GPL). |
| GeoPatternLab Guilloche (web tool) | https://geopatternlab.com/tools/guilloche | Tool; site states output is free for personal and commercial use | — | — | Web tool, SVG/PNG export | — | **Design the rosette by hand here**, then hard-code the params or export an SVG. |
| cf-wallet-replica | https://github.com/zhengge6/cf-wallet-replica | MIT | 1 | — | React + Vite + WebGL | — | Read the README for the **hash-to-seed-to-procedural-material** technique (SHA-256 handle, 24 surface treatments incl. brushed metal). Don't reuse the shader: it replicates Cloudflare's trademarked design. |

## Recommended stack for the weekend MVP

1. **Card component:**
   - `react-parallax-tilt` provides tilt, gyroscope and base glare.
   - Our own CSS layers inside it:
     - **metal base**: stacked `repeating-linear-gradient` brushed texture tinted per tier
     - **guilloche SVG**: generated from the seed
     - **engraved text**
     - **glare** that follows `--mx` / `--my`
2. **Secret rare foil:** vendor `cards-css` (MIT), or write an extra `mix-blend-mode: color-dodge` rainbow gradient layer driven by the same CSS vars, masked (`mask-image`) to the guilloche or the dollar figure.
3. **Guilloche:** a ~30-line TS function `rosette(seed) -> svg path`:
   - Hypotrochoid: `x(t) = (R−r)·cos t + d·cos((R−r)/r · t)`, `y(t) = (R−r)·sin t − d·sin((R−r)/r · t)`.
   - Layer 4 to 8 copies with a small phase or `d` offset.
   - R, r, d come from `sha256(slug)`, kept within tasteful ranges.
   - Rendered as a thin-stroke SVG at 6 to 12% opacity.
4. **Static share image:** `next/og` (Satori) renders a **flat, front-facing** card PNG at 1200x630 (OG) and 1080x1350 (X/LinkedIn portrait).
5. **Motion share (X):** a 5 to 8 second MP4 of the card tilting, recorded server-side or locally via Playwright (`page.video`) on a dedicated `/card/[slug]/render` route that animates the tilt on a timeline. Optional for v1; the OG PNG is enough to launch.

## Satori / @vercel/og: what the share image can and cannot do

From the Satori README on `main` (fetched Oct 30, 2026):
- **Supported:**
  - `mixBlendMode`, `backgroundBlendMode`, `isolation`
  - `filter` (`url()` only for SVG filters in the document) and `backdropFilter` (except `url()`)
  - `boxShadow`, `textShadow`
  - `backgroundClip` (also `WebkitBackgroundClip`), so gradient text works
  - `maskImage` / `mask*`
  - `clipPath` (except `url()` and geometry boxes)
  - `WebkitTextStroke*`
  - `transform` incl. translate3d / rotate3d / matrix3d
  - `fontVariant*` via OpenType features (so `tabular-nums` works if the font has it)
- **Approximated or limited:**
  - `perspective` is **approximated** (affine per element). Exact perspective only via `satori/experimental`, which triangulates elements and makes the SVG larger and slower.
  - In `preserve-3d`, elements are painted back-to-front by centre depth, and intersections aren't cut.
  - Percentages inside `calc()/min()/max()/clamp()` only work for sizes, margins, paddings, insets, gaps, flexBasis and translations.
  - Gradients in oklch/oklab/`color-mix()` get extra stops added (SVG interpolates in sRGB).
  - `light-dark()` always picks light; `color-scheme` is unsupported.
- **Not possible at all:**
  - No React state or effects (`useState`/`useEffect`).
  - No pointer interaction or animation. It's a single static frame.
  - `dangerouslySetInnerHTML` only on `<style>`/`<script>`.
- **Practical rule for Claude Code:**
  - Render the OG card **flat and front-facing** (no tilt), with a **baked "glare" gradient** at a fixed angle to suggest shine, and a static rainbow gradient strip only for Secret rare.
  - Don't depend on blend modes for the core look in the OG image. The final PNG goes through resvg, so check each blend mode in https://og-playground.vercel.app before relying on it, even though Satori lists `mixBlendMode` as supported.
  - Embed fonts explicitly (Satori needs font ArrayBuffers).
  - Pass the guilloche as an inline `<svg>` element or a data-URI `<img>`.
- **Next.js usage:** `app/card/[slug]/opengraph-image.tsx` exporting `ImageResponse` from `next/og`, with `size = { width: 1200, height: 630 }`.
