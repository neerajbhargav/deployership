# Deployership: share pipeline

Goal: every card makes three share assets.

1. **Link preview**: a static 1200×630 PNG served via OG and Twitter meta. It's what shows when someone pastes the card URL.
2. **Tilt loop video**: a 5–8 s MP4 of the card tilting with the foil moving. Upload it natively to X. This is the asset that stops scrolling.
3. **Live card page**: the interactive 3D card, which tilts with the pointer or phone gyroscope, plus receipts on the back.

Checked 2026-10-30. Sources are inline. **UNVERIFIED** = not confirmed against an official doc this pass.

---

## 1. Link preview meta (X + Open Graph + LinkedIn)

```html
<meta property="og:title" content="Handy by CJ Pais · Holo · Deployership" />
<meta property="og:description" content="6.19M downloads · 66 releases · updated 3 days ago" />
<meta property="og:image" content="https://<domain>/card/handy/opengraph-image.png?v=<hash>" />
<meta property="og:image:width" content="1200" />
<meta property="og:image:height" content="630" />
<meta property="og:url" content="https://<domain>/card/handy" />
<meta property="og:type" content="website" />
<meta name="twitter:card" content="summary_large_image" />
<meta name="twitter:image:alt" content="Deployership card for Handy: Holo tier, 6.19M downloads" />
<!-- twitter:title / twitter:image fall back to og:* -->
```
In the Next.js App Router, use the `generateMetadata()` export plus an `opengraph-image.tsx` file in the route folder.

**X (`summary_large_image`)**
- Official card docs have been mostly removed from developer.x.com. The last documented spec, quoted on X's dev forum and in archived docs: **about 2:1, minimum 300×157, maximum 4096×4096, under 5 MB, JPG/PNG/WEBP/GIF, only the first GIF frame is used, SVG not supported.** The crawler transcodes images to JPG. Sources: https://devcommunity.x.com/t/degraded-image-quality-in-summary-cards-w-large-image/81228, https://developer.x.com/en/docs/x-for-websites/cards/guides/troubleshooting-cards
- Common practice is **1200×630 or 1200×628**. One image works for X, LinkedIn and OG.
- **The Card Validator preview was removed in Aug 2022.** The only check now is pasting the link into the X composer (https://projectrankup.com/blog/twitter-card, secondary source).
- X caches card images per URL. **Version the image URL** (`?v=<hash of card data>`) whenever a card's tier or numbers change. The troubleshooting doc recommends a query string to force a re-fetch.
- Don't block X's crawler in robots.txt. Vercel's docs recommend `Allow: /api/og/*` (or your image route) in robots.txt.

**LinkedIn** (https://www.linkedin.com/help/linkedin/answer/a521928)
- Required tags: `og:title`, `og:image`, `og:description`, `og:url`.
- Image: **max 5 MB, minimum 1200×627, ratio 1.91:1**. Images under 401 px wide show as a thumbnail.
- Re-scrape with LinkedIn Post Inspector (https://www.linkedin.com/post-inspector/). UNVERIFIED this pass, but it's the standard tool.

**Open Graph** spec: https://ogp.me/

---

## 2. Rendering the static preview

### Option A: `next/og` (`ImageResponse`, built on Satori + Resvg)
- Docs: https://vercel.com/docs/og-image-generation. Already included in the Next.js App Router, nothing to install.
- Limits: **flexbox only (no `display: grid`)**, a subset of CSS, **ttf/otf/woff fonts only (not woff2) per Vercel's docs**, and a **500 KB bundle limit** including fonts and images. Recommended size 1200×630. Responses are cached on the CDN.
- Upstream Satori README (https://github.com/vercel/satori) now lists 3D transforms (`rotateX/Y`, `translate3d`, `matrix3d`) as supported, perspective "approximated" (exact only in `satori/experimental`), plus `filter`, `backdropFilter`, `mixBlendMode`, `boxShadow`, `mask*`, `clipPath`. Satori itself also lists WOFF2. **UNVERIFIED:** whether the Satori version bundled in your `next/og` has all of this. Test before relying on blend modes or perspective.
- **Best for:** a clean flat front view of the metal card. Fast and cheap.

### Option B: screenshot the real card in headless Chromium (recommended for the holo look)
- The real card uses CSS blend modes, gradients and pointer-driven custom properties (pokemon-cards-css style). Satori won't match it pixel for pixel. Render `/card/[slug]?frame=still&angle=-12,8` in Playwright and save a 1200×630 PNG to storage (Vercel Blob or Supabase Storage). Point `og:image` at the stored file.
- Run it at mint time, in a script or job. Don't run Chromium inside a Vercel function for v0, because of bundle size and cold starts (UNVERIFIED limits; `@sparticuz/chromium` exists for serverless if needed later).
- **Weekend v0:** Option A for the preview image. Option B in the local mint script for Series 1 (you're pre-minting ~50 cards anyway).

---

## 3. Tilt loop video for X

**X media specs** (https://docs.x.com/x-api/media/quickstart/best-practices)
- Recommended: **H.264 High Profile, 30 or 60 FPS, 1280×720 (landscape) / 720×1280 (portrait) / 720×720 (square)**. Aspect 16:9 or 1:1. Minimum video bitrate 5,000 kbps. Audio AAC-LC 128 kbps if present.
- Hard rules: **≤ 60 FPS; dimensions between 32×32 and 1280×1024**; aspect between 1:3 and 3:1; **pixel aspect 1:1; YUV 4:2:0 only; no open GOP; progressive scan**; minimum 0.5 s.
- Size and duration: default accounts get 20 min / 8 GB per post video. Premium gets 125 min / 16 GB. A 6 s loop is a few MB.
- Animated GIF alternative: ≤ 15 MB, ≤ 1280×1080, ≤ 350 frames. It loops reliably but looks worse.
- **Use 720×720 square** (fits the timeline, within limits on any account) or 1280×720. **Don't use 1080×1080** for non-Premium uploads: it's over the 1024 px height cap in the Advanced spec.

**How to render the loop (deterministic frames, then ffmpeg)**
1. Give the card component a `?t=` or `window.__setTime(ms)` hook that sets tilt and foil from a time value instead of the pointer, for example a figure-8 tilt with ±12° rotateY and ±8° rotateX.
2. In Playwright, set the viewport to 720×720 with `deviceScaleFactor: 1` (or 2, then downscale). Loop over 180 frames (6 s × 30 fps), call `__setTime`, and `page.screenshot()` each frame.
3. Encode (ffmpeg is installed at `/opt/homebrew/bin/ffmpeg`):
   ```bash
   ffmpeg -framerate 30 -i frames/%04d.png -c:v libx264 -profile:v high -pix_fmt yuv420p \
     -crf 16 -preset slow -g 30 -keyint_min 30 -sc_threshold 0 -movflags +faststart -an card.mp4
   ```
   `-g 30` with `-sc_threshold 0` gives closed, regular GOPs. `yuv420p` is required. `-an` means no audio. Make frame 180 match frame 0 so it loops seamlessly.
- **Not recommended:** Playwright `recordVideo` (https://playwright.dev/docs/videos). It records WebM at a fixed lower quality, timing jitters, and you'd re-encode anyway. Fine for a quick preview, not for the hero asset.
- **Remotion** (https://www.remotion.dev): React-to-video, very good for polished loops and batches. Check the license (https://www.remotion.dev/docs/license): free tier eligibility, and companies over a size threshold need a paid license. Heavier setup, so treat it as phase 2.
- **Gotcha:** web intents (`https://twitter.com/intent/tweet?text=…&url=…`, also served at `x.com/intent/post`, UNVERIFIED) **can't attach media**. The intent posts text plus a link, and the link unfurls the static OG image. Video needs either:
  - (a) a "Download video" button and the user attaches it manually, or
  - (b) on mobile, `navigator.share({ files: [mp4File], text, url })`. The Web Share API with files works in iOS Safari and Android Chrome; desktop support varies (UNVERIFIED per browser). Feature-detect with `navigator.canShare({files})`.
- Suggested flow: **"Share on X" = intent with text + card URL** (the static preview unfurls), plus a **"Download tilt video"** button, plus `navigator.share` on mobile. The launch posts themselves should always use the native video.

---

## 4. Live card page (3D)

Open-source references for the foil look (respect the licenses):
- **simeydotme/pokemon-cards-css** (GPL-3.0). The reference CSS holo, using transforms, gradients, blend modes and filters. https://github.com/simeydotme/pokemon-cards-css. The author also publishes **hover-tilt** for an easier version. GPL means don't copy the code into a closed or MIT repo. Re-implement the technique.
- **kongyo2/cards-css** (npm `@kongyo2/cards-css`). Framework-agnostic, 14 foils, pointer plus gyroscope, no dependencies. https://github.com/kongyo2/cards-css. License not verified this pass; check before use.
- **Tmauc/prismo** (MIT). React holo/foil, CSS-only, about 3 KB gzipped. https://github.com/Tmauc/prismo
- **Vercel Ship 2024 3D lanyard badge** (React Three Fiber + Rapier physics). https://vercel.com/blog/building-an-interactive-3d-event-badge-with-react-three-fiber. Use it if you want the "dropping badge" moment. Heavier than CSS.

Gotchas:
- iOS needs `DeviceOrientationEvent.requestPermission()` from a user gesture before gyroscope tilt works. Show a "Tap to tilt" button.
- Respect `prefers-reduced-motion`: show a static angle instead.
- The page must also render server-side as a plain static card, both for crawlers and for the screenshot-based OG render (Option B).

---

## 5. Embeds and badges (later phase)

- README badge: `/badge/<slug>.svg`, a small SVG rendered with Satori or a hand-written SVG template, linking to the card page. Use SVG for GitHub READMEs. GitHub proxies images through camo and caches them, so version the URL if you need freshness.
- Embed snippet: an `<iframe src="https://<domain>/embed/<slug>">` with fixed width and height, for landing pages.
