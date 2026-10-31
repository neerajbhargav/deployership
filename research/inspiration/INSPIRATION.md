# Deployership: design inspiration

Researched Oct 30, 2026. Every screenshot in this folder was captured live that day (retina, about 2880x1800 JPEG). Each one shows only the first viewport. Open the URL to see motion, because most of these references are about how they move.

**The chosen direction:**
- Common to Gold tiers are a brushed-metal, engraved credential card.
- Full rainbow holo appears only on the Secret rare tier.
- The dollar figure is printed like currency: guilloche rosette, serial number, foil seal.
- Taste bar: quiet luxury (Italian soft tailoring, Japanese minimal). Judge everything at 390px phone width first.

---

## 1. Card materials and foil

| Ref | Screenshot | Steal | Avoid |
|---|---|---|---|
| Pokemon Cards CSS (simeydotme), https://poke-holo.simey.me/ | `01-holo-poke-holo-simey.jpg` | The gold reference for layered holo: a base image, then a **shine layer** (gradient plus `mix-blend-mode: color-dodge`), then a **glare layer** (radial gradient that follows the pointer). Every effect is driven by CSS custom properties (`--pointer-x`, `--pointer-y`, `--background-x`) set from JS. Use this layer stack for the Secret rare tier only. "Common" cards get just tilt plus glare, which is exactly the restraint we want. | **GPL-3.0. Do not copy code** (it would force Deployership to be GPL). Re-derive the technique from the css-tricks write-up and the MIT libraries listed in CARD-LIBRARIES.md. Avoid Pokemon visual language (yellow borders, HP-style stats, game fonts). |
| Pokemon 151 version, https://poke-151.simey.me/ | `02-holo-poke-151-simey.jpg` | Newer foils (sparkle, "master ball" pattern foil, texture-masked holo). The **masked foil** idea is the one to take: holo only shows through a mask, such as the engraved logo or the dollar figure, while the rest of the card stays metal. That's the "secret rare that's still classy" move. | Same GPL-3.0 constraint. |
| cards-css (kongyo2), https://kongyo2.github.io/cards-css/ | `04-holo-cards-css-kongyo2.jpg` | **MIT**, framework-agnostic, 14 foils (holo, reverse, cosmos, gold, aurora, oilslick, mosaic...) with **procedurally generated textures** and **gyroscope support**. `createHoloCard({ image, effect })`. The `gold` and `none` (tilt + shine + glare) effects map to our metal tiers, and `holo` or `aurora` to Secret rare. | Only 11 stars, single maintainer. Vendor it (MIT allows that) instead of trusting it as a dependency. Defaults are TCG-flavoured, so tone down saturation. |
| prismo (Tmauc), https://prismo-docs.vercel.app/ | `05-holo-prismo-docs.jpg` | React component, CSS-only, about 3KB, with a `rarity` prop (holo, rainbow, gold secret, radiant...). The **rarity-as-prop API** is the right mental model for our `tier` prop. | 0 stars. GitHub reports no LICENSE file, though `packages/react/package.json` says MIT. Treat the license as unverified: reference only, don't install. |
| Cloudflare Wallet handle card, https://cloudflare.pay/ | `09-metal-cloudflare-wallet-handle.jpg` | **The closest single reference to what we want.** A large credit-card-ratio card with a procedurally generated material (WebGL shader, warm marble/metal swirl, a light streak), a big **embossed handle** in the center, and tiny **monospace uppercase metadata in the corners** ("OCTOBER / 2026", "IDENTITY · ACCOUNT & AGENT", "ONE OF ONE", "yourname.cloudflare.pay"). An independent replica (github.com/zhengge6/cf-wallet-replica, MIT, 1 star) documents the technique: **SHA-256(handle) gives a seed, which picks a palette and one of 24 surface treatments** (brushed metal, marble, leather, frost...). Steal the **deterministic material from a hash** idea: every app or builder gets a unique but stable metal finish seeded from its slug. | Don't copy Cloudflare's look or the replica's shader verbatim (it is a pixel copy of a trademarked site). Write our own shader or CSS. The card is landscape; ours can be portrait (trading card) or landscape (credential). Decide once. |

## 2. Tilt and 3D interaction

| Ref | Screenshot | Steal | Avoid |
|---|---|---|---|
| hover-tilt (simeydotme), https://hover-tilt.simey.me | `03-tilt-hover-tilt-simey.jpg` | **MIT** web component plus Svelte, from the same author as the Pokemon cards. Tilt plus **glare plus mask** (glare restricted to a shape). This is the legally clean path to "Simey-quality" motion. Works in React as a custom element. | Web component in React 18 needs `ref` wiring for props; React 19 handles custom elements natively. |
| Atropos, https://atroposjs.com | `22-tilt-atropos.jpg` | **MIT**, 3.6k stars. Touch-friendly **multi-layer parallax**: `data-atropos-offset` per layer, so the engraved text, the guilloche, and the icon sit at different depths. Good for the hero card on the landing page. | Its parallax depth can look toy-like. Keep offsets small (1 to 3) for the luxury feel. |
| react-parallax-tilt, https://mkosir.github.io/react-parallax-tilt | `23-tilt-react-parallax-tilt.jpg` | **MIT**, about 1.1k stars, actively maintained (pushed Oct 22, 2026). Simplest React option: `<Tilt glareEnable glareMaxOpacity={0.25} gyroscope perspective={1000}>`. Built-in gyroscope. **Recommended default** for the card component. | Glare is a single gradient. Add our own foil layers on top. |
| Vercel Ship '24 lanyard badge, https://vercel.com/blog/building-an-interactive-3d-event-badge-with-react-three-fiber | `07-badge-vercel-ship-lanyard-blog.jpg` | A **physical** card: React Three Fiber plus drei plus `@react-three/rapier` rope joints, so the badge drops in on a lanyard and you drag it around. Vercel's stated goal: "a highly shareable element that rewards the user for signing up." The pattern to copy is **an earned reward moment**, the card dropping in when your app is verified. | Heavy (three.js, a physics engine, GLB assets). Use it at most for **one** moment (the "your card is ready" reveal). Never on the directory grid. Weekend scope: skip it and use CSS tilt. |
| GSAP Vault "Metal Fold", https://gsapvault.com/effects/metal-fold | `21-metal-gsap-metal-fold.jpg` | Shows that brushed silver and copper can be done **procedurally in WebGL without textures**, with studio-light bands. Also has a static poster fallback for reduced motion and no WebGL. Copy that fallback discipline. | Paid effect (GBP 7). Don't buy or copy it; it's a material reference only. |

## 3. Share and ticket mechanics

| Ref | Screenshot | Steal | Avoid |
|---|---|---|---|
| Supabase Launch Week 15 ticket, https://supabase.com/launch-week/tickets/danbeech | `08-ticket-supabase-lw15.jpg` | The **page structure for a shared card**: left side shows giant type ("LW 15"), "Dan's Ticket", a "Want your own?" headline and a "Customize your ticket" CTA. Right side shows the card on a dark panel, with a **copyable short URL** under it (`.../launch-week/tickets/danbeech`). Footer metadata: "Ticket ID: #59248 · Claimed at: 30 Oct / 22:00". Every shared link is also a conversion page. Copy this layout for `/card/[slug]`. | The ticket itself is plain (no foil). Our card must carry more weight. |
| Vercel Ship badge (above) | `07-...` | Reward for signing up. | |
| GitFC, https://gitfc.vercel.app/ | `06-card-gitfc-football.jpg` | "Enter any GitHub username, no OAuth", **auto OG embeds**, HD PNG download for README badges, **rarity tiers chosen by the user**. The no-login path is right for discovery. | **Cautionary tale.** Stats are game-ified (PAC/SHO/DRI) and rarity is self-selected, so the card means nothing. Its counter showed only "Join 413 developers who generated cards". **Deployership must earn the tier from evidence and never let users pick it.** |

## 4. Credential and metal look

| Ref | Screenshot | Steal | Avoid |
|---|---|---|---|
| Amex Platinum, https://www.americanexpress.com/us/credit-cards/card/platinum/ | `20-metal-amex-platinum.jpg` | **The best reference for the Common to Gold tiers.** Brushed platinum with an **engraved guilloche border frame**, a centurion medallion as the central seal, a small **"MEMBER SINCE 09" stamp**, and cardholder name in a plain engraved sans. Our equivalent: the app icon as the medallion, a **"VERIFIED SINCE 2024" stamp**, and the maker's name engraved bottom-left. | The (old Centurion URL https://www.americanexpress.com/en-us/charge-cards/centurion/ returned "Page Not Found" on Oct 30, 2026, so it was skipped.) Avoid the busy Amex brand chrome. |
| Apple Card, https://www.apple.com/apple-card/ | `19-metal-apple-card.jpg` | The opposite pole: **near-empty titanium** with only a laser-etched logo and name. The in-app card shows a soft **pastel colour wash that shifts**. The pastel wash is the tasteful version of holo. Consider it for Secret rare instead of full Pokemon rainbow. | The hero screenshot is mostly marketing type; the card sits below the fold. |
| CSS brushed metal (codepen oobleck), https://codepen.io/oobleck/full/MYBvGa | `18-metal-css-brushed-codepen.jpg` | Pure-CSS brushed metal from stacked `repeating-linear-gradient` (linear) and `repeating-radial-gradient` / conic (radial "machined" finish) plus inset box-shadows for bevel. The radial version reads as **machined aluminium**, good for a coin or seal. | Dated 2011-era bevel look. Keep the texture, drop the heavy bevel shadows. Has a CodePen ad in the screenshot. |
| Cloudflare Wallet (section 1) | `09-...` | Embossed type on metal. | |

**Engraved type recipe** (works in browsers and, for the flat render, in Satori since `textShadow` is supported): text colour about 8% darker than the metal, plus `text-shadow: 0 1px 0 rgba(255,255,255,.35), 0 -1px 0 rgba(0,0,0,.25)`.

## 5. Money printing (guilloche, serials, seals)

| Ref | Screenshot | Steal | Avoid |
|---|---|---|---|
| GeoPatternLab Guilloche, https://geopatternlab.com/tools/guilloche | `16-money-guilloche-geopatternlab.jpg` | Layered spirograph rosettes with params **Ring R, Wheel r, Pen d, Layers, Stroke**, and SVG export. States that output is free for personal and commercial use. Use it to design the rosette by hand, then hard-code the params. | It's a tool, not a library. |
| Guilloche Pattern Generator (prabinpebam), https://prabinpebam.github.io/guilloche/ | `24-money-guilloche-prabinpebam.jpg` | Clear parameter set (R=136, r=39, d=95, layered curves, offset, t-range, "perfect closure" rotations). Shows the **math is tiny**: hypotrochoid `x = (R-r)cos t + d cos((R-r)t/r)`, `y = (R-r)sin t - d sin((R-r)t/r)`, layered N times with a phase offset. **Generate our own SVG path at build time from the card's seed**, so every card gets a unique rosette (like banknote security printing). | Repo has **no license** (all rights reserved). Do not copy its code; the equations are public math. |
| Guilloche Studio, https://guillochestudio.com/ | (none) | Listed for reference only. | **Failed to load** (chrome error page) on Oct 30, 2026. Screenshot deleted. |
| Amex Platinum border (section 4) | `20-...` | Fine-line border frame as a security print. | |

**Currency-print checklist for the dollar figure:**
- Tabular, slightly condensed serif or grotesk numerals, large.
- A guilloche rosette behind the figure at 6 to 10% opacity.
- A **serial** like `SL-0042 · SERIES 1` in mono caps, top-right.
- A **foil seal** (a circular machined-metal disc with the tier name around its edge) overlapping the bottom edge.
- **Microtext** line ("VERIFIED FROM PUBLIC SOURCES · HOMEBREW · GITHUB · APP STORE") along the border, at about 6px.
- A tiny "ESTIMATE · TAP FOR METHOD" note. Credibility beats hype.

## 6. Directory and site layout

| Ref | Screenshot | Steal | Avoid |
|---|---|---|---|
| Macapp Supply, https://macapp.supply/ | `10-dir-macapp-supply-home.jpg` | Hand-curated shelf; homepage "laid out like a very tidy Dock" (per thatappleguide.com). Big app icons, All/Hot/Latest tabs, **"N online" live counter**, ⌘K search, "Submit an app" and "Sponsor" in the nav. Icon-first grid. | Pure directory with no proof. Sponsor slots are the business model; Deployership stays free and unpaid. |
| TryMacApps, https://www.trymacapps.com/ | `11-dir-trymacapps-home.jpg` | Card fields: tagline, Category, Pricing (Free/Freemium/Paid), "Added N days ago", "Editor's Choice" badge. A **"Best X alternative for Mac (2026)" blog for SEO**. | The flood of "Added today" listings is exactly the trust problem Deployership solves. Avoid unverified volume. |
| Curated Supply, https://www.curated.supply/ | `12-dir-curated-supply-home.jpg` | The quiet-luxury tone: big product photography on light ground, brand · category line, price, small "Staff Pick" tag, category chips, "Updated every Sunday" plus weekly newsletter. **Weekly drop cadence and the restraint are the tone to copy.** | Physical products, not software. |
| Awesome Mac Apps, https://awesomemac.dev/ | `13-dir-awesomemac-dev.jpg` | 1,404 apps, 64 categories, filters (open source / free / App Store / native), and **"a dot means open source and updated in the last 90 days"**. The closest existing freshness signal. "Most-starred open-source apps · stars updated Oct 24, 2026". | Stars only. No installs, no releases, no card, no personal scan. Deployership's moat is evidence depth plus the share card. |
| TrustMRR leaderboard, https://trustmrr.com/ | `14-proof-trustmrr-leaderboard.jpg` | **Proof-first leaderboard**: every number is verified from a provider API, rank column, and the founder's X handle and follower count next to each startup. | Marketplace and ad monetization, which we can't do. |
| TrustMRR startup page, https://trustmrr.com/startup/datafast | `15-proof-trustmrr-startup-page.jpg` | **Template for our `/app/[slug]` proof page**: big verified number, "Revenue is verified with Stripe API key. Last updated: <timestamp>", founder card, founded date, "Startup insights" block. TrustMRR also serves a **machine-readable `.md` version of each page** (`/startup/datafast.md`), so copy that for AI and agent discoverability (`/app/handy.md`). | |

---

## Synthesis: what the Deployership card should be

1. **Material from a hash, tier from evidence.** Seed the metal finish and guilloche rosette from `sha256(slug)` so every card is unique (Cloudflare Wallet idea), but **the tier (Common, Foil, Holo, Gold, Secret rare) comes only from verified evidence**. Never let anyone choose it (GitFC's failure).
2. **Amex Platinum layout:**
   - App icon as the central medallion
   - Name engraved
   - "VERIFIED SINCE" stamp
   - Guilloche border
   - Mono caps metadata in the corners (Cloudflare)
   - Serial `#042 · SERIES 1`
3. **Holo is a reward, and it's masked.** Common to Gold use tilt plus a soft glare on brushed metal. Secret rare adds a holo layer **masked to the guilloche or the dollar figure** (151-style masked foil). Consider an Apple-Card pastel wash instead of saturated rainbow.
4. **The share page is the Supabase ticket layout:** card on the right, "<Maker>'s card · Want yours?" on the left, a copyable short URL, card ID and verification timestamp in the footer.
5. **Motion budget:** CSS 3D plus pointer and gyroscope tilt on every card (react-parallax-tilt or hover-tilt). Reserve a React Three Fiber lanyard-style drop for at most one "your card is ready" moment, and skip it for the weekend MVP.
6. **The X post format:**
   - A 5 to 8 second MP4 of the card tilting, recorded with Playwright screen capture or canvas `captureStream`. X autoplays video; a still can't show foil.
   - A flat OG PNG for link previews (see the Satori notes in CARD-LIBRARIES.md).
