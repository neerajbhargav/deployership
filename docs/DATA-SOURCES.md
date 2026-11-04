# Deployership: data sources

Everything here was checked live on **2026-10-30**. Trimmed real responses are in `research/data/samples/`. Anything not confirmed live is marked **UNVERIFIED**.

The pipeline: **local scan** (what is installed) → **match** (Homebrew cask / Mac App Store / Sparkle feed / GitHub) → **evidence** (installs, releases, age, rating) → **card**.

On Neeraj's Mac the rough version matched **33 of 41 third-party apps (80%)**: 28 via Homebrew and 5 via the App Store. Sparkle feeds cover some of the leftover indie apps.

---

## 1. Homebrew cask catalog (the main matching table)

- **Endpoint:** `GET https://formulae.brew.sh/api/cask.json`
- **Auth:** none. **Rate limit:** none documented. It's a static file on a CDN.
- **Size:** **19,312,594 bytes (~19 MB)** with **7,822 casks**. Response headers: `etag`, `last-modified`, `cache-control: max-age=600`.
- **Caching:** never fetch it per user request. Fetch once (cron or build step, at most daily), send `If-None-Match` with the stored etag, and boil it down into a small lookup table of `appNameLower -> token` plus just the fields below. Store that table as JSON in the repo, Vercel Blob, or a Supabase table. The cut-down file is a few hundred KB.
- **Per-cask endpoint:** `GET https://formulae.brew.sh/api/cask/<token>.json`. Same fields plus `analytics` (see §2). Sample: `samples/homebrew-cask-handy.trimmed.json`.
- **Sample:** `samples/homebrew-cask-catalog.trimmed.json` (handy, muse, raycast, obsidian, feather).

**Fields we use**

| Field | Use |
|---|---|
| `token` | stable ID, e.g. `handy` |
| `name[]` | display names (an array) |
| `desc` | one-line description for the card |
| `homepage` | the maker's site. Sometimes a GitHub URL. |
| `url` | download URL. **4,299 casks download from `github.com`**, so it's the best way to get `owner/repo`. |
| `version` | current version Homebrew knows about. Compare it with the local `CFBundleShortVersionString` to spot outdated installs. |
| `artifacts[]` | find the object with an `app` key to get the `.app` filename(s) |
| `deprecated`, `deprecation_date`, `deprecation_reason` | **237** casks are deprecated |
| `disabled`, `disable_date`, `disable_reason` | **880** casks are disabled |
| `auto_updates` | **2,058** casks have it set to true. The app updates itself, so a stale Homebrew `version` doesn't mean the app is stale. |

**Matching a local `.app` to a cask**

```text
for cask in casks:
  for artifact in cask.artifacts:
    if artifact is an object with key "app":
      for entry in artifact.app:
        if entry is a string:  key = entry.lower()               # "Handy.app"
        if entry is an object: key = entry.target.lower()         # renamed on install
          # e.g. thorium: ["Thorium.app", {"target": "Thorium Browser.app"}]
          # also index the source name ("thorium.app"); the installed name is the target
```
- Of all `app` entries, 4,242 are strings and 63 are `{target: ...}` objects. Handle both.
- **3,609 casks have no `app` artifact** (pkg installers, fonts, CLIs). They will never match a `.app` name, which is fine.
- **141 app names belong to more than one cask**, for example `firefox.app`, `telegram.app`, `1password.app` and `eclipse.app` (variants like `@beta` or `@developer-edition`). When a name is ambiguous, prefer the token without `@`, then check `CFBundleIdentifier` or the version.
- Compare names case-insensitively. Some users rename apps, so names won't always match.
- **Real case: `muse`** has `disabled: true` with `disable_reason: "requires a signed download URL, which is not supported by Homebrew"` and `disable_date: 2026-10-01`. That's a Homebrew packaging problem, **not an abandoned app**. Never turn `disabled`/`deprecated` into a "dead" label. Show the reason as a fact.

---

## 2. Homebrew install analytics (the "real usage" number)

- **Endpoints:** `GET https://formulae.brew.sh/api/analytics/cask-install/{30d,90d,365d}.json`
- **Auth:** none. **Sample:** `samples/homebrew-analytics-cask-install-30d.trimmed.json`
- **Shape:** `{category, total_items, start_date, end_date, total_count, items:[{number, cask, count, percent}]}`. The 30-day file on 2026-10-30 had `total_items: 13818` and `total_count: 2,389,473`. Top three: codex 188,584, android-platform-tools 71,193, claude-code 61,658.
- **Gotcha: `count` is a string with commas** (`"188,584"`). Parse it with `int(s.replace(',', ''))`. `percent` is also a string.
- **Gotcha:** `items` includes tap casks like `sikarugir-app/sikarugir/sikarugir`. Match on the exact `cask` string.
- **Per cask:** `cask/<token>.json` → `analytics.install.{30d,90d,365d}.{token: n}`. These are real integers. Handy: **30d 3,431 · 90d 6,595 · 365d 16,082**.
- **Caveats** (from https://docs.brew.sh/Analytics):
  - Analytics are anonymous and opt-out (`brew analytics off` or `HOMEBREW_NO_ANALYTICS=1`), so the counts **undercount**.
  - Events are kept for 365 days.
  - These are **install events**, not active users. CI installs are flagged but can still be in the totals (UNVERIFIED whether they're excluded from the public aggregates).
  - Wording on cards: "16K installs via Homebrew in the past year". Never "16K users".

---

## 3. GitHub REST (releases, freshness, downloads, maker)

- **Endpoints used:**
  - `GET https://api.github.com/repos/{owner}/{repo}` → `stargazers_count, forks_count, open_issues_count, created_at, pushed_at, archived, disabled, license, homepage, topics, owner.login, owner.avatar_url`. Sample: `samples/github-repo-handy.trimmed.json`
  - `GET /repos/{o}/{r}/releases/latest` → `tag_name, published_at, prerelease, assets[].download_count`. Sample: `samples/github-release-latest-handy.trimmed.json`
  - `GET /repos/{o}/{r}/releases?per_page=100` (paginate with the `Link` header). Sum `assets[].download_count` **only for app files** (`reference/downloads.py`, tested on real asset names): installers (.dmg .pkg .exe .msi .deb .rpm .AppImage) plus the file type the Homebrew cask installs (Maccy ships only `Maccy.app.zip`). Never count updater manifests (.json, .xml, .yml), signatures, checksums, `.blockmap`, `.delta`, dSYM debug symbols, or archives the cask doesn't install. **Gotcha (found 2026-10-31):** the all-asset sum inflated Handy from 1,523,624 to 6,224,046, because 4.57M were fetches of the Tauri updater's `latest.json`. App files can still include auto-updates (Maccy's Sparkle appcast points at the same `Maccy.app.zip`), so the card says "release downloads" and the receipt says "installers only; may include auto-updates; not unique users". **Handy: 66 releases, 1,523,624 release downloads (2026-10-31).**
  - **Prereleases** (`prerelease: true`: weekly builds, release candidates) are left out of "latest release" and the Gold month count, except for channel casks such as `thaw@beta`. GitHub's `/releases/latest` also skips them. Found in the 2026-11-01 spot check: FreeCAD's five newest releases were all prereleases (docs/SPOT-CHECK.md).
  - `GET /repos/{o}/{r}/languages` → bytes per language. Sample: `samples/github-languages-handy.json`
  - `GET /users/{login}` → `name, followers, twitter_username, avatar_url`. Use it for the maker line on the card.
- **Rate limits** (https://docs.github.com/en/rest/using-the-rest-api/rate-limits-for-the-rest-api):
  - Unauthenticated: **60/hour per IP**. With a token: **5,000/hour**.
  - Secondary limits: max 100 concurrent requests, 900 points/min per endpoint.
  - Read the `x-ratelimit-remaining` and `x-ratelimit-reset` headers. Back off on 403/429 and honor `retry-after`.
- **Conditional requests:** responses carry an `ETag` (weak, `W/"..."`). Sending `If-None-Match` returns **304** (verified live). **Gotcha (seen live): unauthenticated 304s still used up quota** (remaining went from 45 to 42 across my calls). GitHub's docs say a 304 is free only when the request is authorized. **Always use a token server-side** (`GITHUB_TOKEN` env, fine-grained, public read-only).
- **Getting owner/repo:** regex `github\.com/([^/]+)/([^/#?]+)` on the cask `url` first, then `homepage`. Strip `.git`. Examples: `https://github.com/cjpais/Handy/releases/download/...` → `cjpais/Handy`.
  - **Gotcha:** some apps ship through a separate releases repo. Obsidian's cask url points to `obsidianmd/obsidian-releases`, which isn't the source code. A releases repo shows freshness but not open source. Check `license` and `languages` before calling an app "open source".
- **Gotcha:** `releases/latest` excludes prereleases and drafts, and returns 404 when a repo has no releases. Fall back to `pushed_at`.
- Real freshness from Neeraj's Mac: GridCraft, WordCraft, Vorssaint and T3 Code released 2–3 days ago. Handy 28 days ago. **Feather (`feather-wallet/feather`) last released 2025-04-14, 565 days ago.**

---

## 4. Apple iTunes Lookup/Search (Mac App Store apps)

- **Lookup:** `GET https://itunes.apple.com/lookup?bundleId=<CFBundleIdentifier>&entity=macSoftware` (add `&country=us`)
- **Search:** `GET https://itunes.apple.com/search?term=<q>&entity=macSoftware&limit=N`
- **Auth:** none. **Rate limit:** "limited to approximately 20 calls per minute (subject to change)". Source: https://performance-partners.apple.com/search-api. Cache hard, since results change at most daily.
- **Fields:** `trackName, bundleId, kind, version, currentVersionReleaseDate, releaseDate, price, formattedPrice, averageUserRating, userRatingCount, artistName, sellerName, primaryGenreName, trackViewUrl, artworkUrl512, minimumOsVersion`. Samples: `samples/itunes-lookup-whatsapp.trimmed.json`, `samples/itunes-search-things.trimmed.json`
- **Detecting App Store installs locally:** `<App>.app/Contents/_MASReceipt/receipt` exists. On this Mac that's Lightroom, Developer, Outlook, Slack and WhatsApp. `system_profiler` also reports `obtained_from: mac_app_store` (§7).
- **Gotcha 1:** looking up `net.whatsapp.WhatsApp` returned **`kind: "software"`, the iOS listing** (rating count 18.8M), even with `entity=macSoftware`. **Only accept results where `kind == "mac-software"`.** Otherwise fall back to search, or show only the version date.
- **Gotcha 2:** some real Mac apps return **`averageUserRating: 0, userRatingCount: 0`** (Outlook, Slack, Lightroom). Treat 0/0 as "no rating", never as a bad rating.
- `currentVersionReleaseDate` is the freshness signal for App Store apps (WhatsApp: 2026-10-30).

---

## 5. Sparkle appcasts (indie apps outside Homebrew and the App Store)

- Many indie Mac apps update through Sparkle. The feed URL is in `Info.plist` under **`SUFeedURL`**. It's an RSS file with one `<item>` per release.
- **Checked on this Mac:** of 44 apps, **6 bundle `Sparkle.framework` and 5 have `SUFeedURL`**:
  - GotEmail → `https://gotemail.net/appcast.xml`
  - Perplexity → `https://macos-download.perplexity.ai/appcast.xml`
  - PhoneDeck → `https://phonedeck.io/appcast.xml`
  - TickTick → `https://pull.ticktick.com/mac/release_note/mac_appcast.xml`
  - Muse → a facebook.com URL
  - **ChatGPT ships Sparkle but has no `SUFeedURL` in its plist.** The feed is set in code, so the plist route misses it.
- **Fetched live:**
  - GotEmail: 1 item. `pubDate` Fri, 30 Oct 2026, `sparkle:version` 45, `shortVersionString` 0.9.6, `minimumSystemVersion` 15.0.
  - TickTick: 8.2.41 on 23 Oct 2026.
  - PhoneDeck: 4 items, newest 1.4 on 13 Aug 2026.
  - Samples: `samples/sparkle-appcast-gotemail.xml`, `samples/sparkle-appcast-ticktick.head.xml`
- **Parsing:** namespace `http://www.andymatuschak.org/xml-namespaces/sparkle`. The version can be a child element (`<sparkle:version>`) **or an attribute on `<enclosure>`**. PhoneDeck uses the attribute form, so check both. Newest release = max `pubDate`.
- **Gotcha:** web browsers can't read `Info.plist`, so this only works when the input includes the feed URL (CLI, Raycast, or a native app scan). In the paste-a-list web flow, look feeds up from a feed URL table you build server-side for known apps.

---

## 6. Info.plist fields from a local scan

Sample: `../private/local-infoplist-scan.json`. It's Neeraj's real app list, so keep it out of a public repo or scrub it.

| Key | Use |
|---|---|
| `CFBundleIdentifier` | best join key for the App Store lookup. Also helps pick between duplicate cask names. |
| `CFBundleShortVersionString` | installed version, compared to the cask `version` or the latest release |
| `CFBundleVersion` | build number |
| `LSApplicationCategoryType` | e.g. `public.app-category.productivity`. Set on **34 of 44** apps here, so it's a free category label. |
| `SUFeedURL`, `SUPublicEDKey` | Sparkle feed (§5) |
| `Contents/_MASReceipt/receipt` | from the App Store |

Read it with Python `plistlib`, `defaults read "/Applications/X.app/Contents/Info" CFBundleIdentifier`, or `mdls -name kMDItemCFBundleIdentifier -raw`. Spotlight also has `kMDItemAppStoreCategory`.

---

## 7. How regular users get their app list in (no install)

| Path | Verdict |
|---|---|
| **Paste `ls /Applications`** | Works. Names only. Matches through the cask app-name table. Zero friction. **Weekend v0.** |
| **Paste `system_profiler SPApplicationsDataType -json`** | **Best single command.** Took 2.7 s here and gave 392 apps (including system ones). Fields: `_name, path, version, obtained_from (apple / identified_developer / mac_app_store / unknown), signed_by[], lastModified, arch_kind`. **`signed_by[0]` names the developer** (e.g. `Developer ID Application: Pedro Gomes (3D485NHW29)`), which gives you a verified maker name and Team ID for free. `obtained_from: unknown` means unsigned (19 on this Mac). No bundle ID. Filter to `path` starting with `/Applications/` and drop `obtained_from == "apple"`. Sample: `research/private/system-profiler-applications.trimmed.json` (gitignored: apps from Neeraj's Mac). **Gotcha:** `lastModified` can be junk (`1980-01-01` for Claude.app, from zip timestamps), so don't use it as an install or update date. Output is ~160 KB, so offer a copy button with `\| pbcopy`. |
| Chrome File System Access `showDirectoryPicker()` on /Applications | **Blocked.** Chromium's blocklist has `BlockPath::CreateAbsolute("/Applications", kBlockAllChildren)` plus `~/Applications` and `~/Library`. Excerpt in `samples/chromium-fsa-blocklist-excerpt.txt`, source: https://chromium.googlesource.com/chromium/src/+/refs/heads/main/chrome/browser/file_system_access/chrome_file_system_access_permission_context.cc. Don't build on it. Drag-and-drop of a `.app` via `webkitGetAsEntry` and `<input webkitdirectory>` are **UNVERIFIED** and walk thousands of bundle files anyway. Skip both. |
| Raycast extension | Good phase 2. It can call known system binaries (allowed) and read Info.plist, so it gets bundle IDs and SUFeedURL. Store rules (https://developers.raycast.com/basics/prepare-an-extension-for-store): MIT license, npm with `package-lock.json`, a 512×512 icon, **no external analytics**, no Keychain access, no opaque binaries. Review takes days, so it's not a weekend item. |
| Small signed Mac app / menu bar scanner | Most accurate (reads everything locally) but slowest to ship. Needs the Apple Developer Program for Developer ID signing and notarization (US$99/yr is the commonly cited fee, **UNVERIFIED this pass**: price page not fetched). An unsigned app would hit the same Gatekeeper wall this product reports on. Phase 3. |
| `npx deployership` CLI | Good for developers. Reads plists, Sparkle feeds and MAS receipts. Node is commonly installed on developer Macs. Phase 1.5. |

**Recommendation for the weekend:** a web page with two input tabs. (a) "Quick: paste `ls /Applications`". (b) "Best: paste `system_profiler SPApplicationsDataType -json | pbcopy`". Parse both in the browser. Send only app names (plus versions and signer names) to the server for matching. Never upload the raw dump.

---

## 8. Rebuild cost (COCOMO via scc)

- **Tool:** scc https://github.com/boyter/scc (MIT). `brew install scc` installed v4.1.0 here, but **the binary was killed at launch in this sandbox** (Gatekeeper/quarantine, an environment limit). Run it from a normal Terminal, or `go install github.com/boyter/scc/v4@latest` (needs Go ≥ 1.25).
- **Defaults** (scc README): `--avg-wage 56286`, `--overhead 2.4`, `--eaf 1`, `--cocomo-project-type organic` = `"organic,2.4,1.05,2.5,0.38"`. Other types: semi-detached `3.0,1.12,2.5,0.35`, embedded `3.6,1.20,2.5,0.32`.
- **Formula (basic COCOMO, organic):**
  - `effort_pm = 2.4 × KLOC^1.05`
  - `schedule_months = 2.5 × effort^0.38`
  - `people = effort / schedule`
  - `cost = effort × (avg_wage / 12) × overhead`
- **Excluding junk:**
  - `--no-min-gen` drops minified and generated files (heuristics: average line length ≥ 255 bytes, markers like "do not edit").
  - `--exclude-dir vendor,node_modules,dist,build,target`.
  - `.gitignore` is respected by default.
  - Lockfiles are excluded by default.
  - `--format json2` for machine-readable output.
  - Also consider dropping i18n JSON (`-x json`).
- **Built-in LOCOMO:** `scc --locomo` or `--cost-comparison` estimates the **LLM cost to regenerate** the code (tokens, $, hours). scc itself says LOCOMO is "not an industry-standard model … a conversation starter". That's the exact "2016 cost vs 2026 with AI" contrast card, already built in.
- **Illustrative run (my own Python line count, NOT scc)** on a shallow clone of `cjpais/Handy`: about 51.4K non-comment code lines across 320 files (rs/ts/tsx/css/py/swift/…, vendor/target/node_modules excluded). Organic defaults give **about 150 person-months, about 16.8 months, about 8.9 people, about $1.69M**. Treat this as a rough figure. scc's language-aware counting will differ.
- **COCOMO II:** the modern successor (Boehm et al.) with scale factors and effort multipliers. It's what academic studies like the HBS "Value of Open Source Software" paper use. Basic COCOMO is enough for a card **if it's labeled "estimate"**. Show one number, not a ± range: a range needs calibration against projects with known cost first (DECISIONS.md #32).
- **Server-side:** don't clone repos per request. Precompute for Series 1 apps in a script (clone `--depth 1` → scc json2 → store the result).

---

## 9. Market value (opt-in only)

- **Acquire.com, January 2026 multiples report** (https://blog.acquire.com/acquire-com-biannual-acquisition-multiples-report-jan-2026). What the page says:
  - Median confirmed SaaS **profit multiple 3.9x in both 2024 and 2025**. Confirmed multiples averaged "in the low-to-mid 4x range".
  - Covers businesses typically under $10M enterprise value.
  - Public SaaS revenue multiples went from 17x (2022) to about 7x (2023–24) to about 5.5x (end of 2025).
  - Average margin of listed profitable SaaS: 71% (2024 and 2025). Average time on market: 81 days.
  - Buyers anchor on verified historical profit, not forecasts.
- **TrustMRR verification model:** founders verify revenue by connecting a **read-only Stripe API key** (Marc Lou, https://newsletter.marclou.com/p/i-made-an-app-in-24-hours-and-20-378-the-next-day). TrustMRR listing pages show "Revenue is verified with Stripe API key", and other providers too (e.g. "DodoPayment API key" on the TryMacApps listing: https://trustmrr.com/startup/trymacapps).
- **Rule (DECISIONS.md #33):** show a market valuation scenario only when the builder connects a payment provider (Stripe restricted key with read access to charges/balance). Stripe gives **revenue, not profit**. Profit needs expenses the builder enters, each with its provenance; otherwise show a clearly labeled revenue-based scenario. The multiple is an assumption, shown as one; never call the result an appraisal. **Never guess revenue for someone else's app.** Ships after launch (#30).

---

## 10. How `scripts/refresh.py` finds the optional sources (2026-11-01)
- **Mac App Store:** the bundle ID comes from the cask itself: the `uninstall` step's `quit` value, else a `~/Library/Preferences/<id>.plist` or `~/Library/Containers/<id>` zap path. Then `lookup?bundleId=<id>&entity=macSoftware&country=us`, keeping only `kind == "mac-software"`. One call every 3.2 s across all threads (Apple's ~20 a minute). No name search: a name match can be a different app.
- **Sparkle:** an `appcast*.xml` asset on one of the five newest GitHub releases, else `appcast.xml` at the repo root. Dates are RFC 822 in most feeds, but some write an ISO date (Maccy); both are read.
- **Raw responses:** every response is kept gzipped in `data/raw/<cask>/` (gitignored; the daily workflow keeps it as an artifact for 90 days).

## 11. `shipped.json` (builder-supplied, optional)
A builder can add `shipped.json` to the root of the repo's default branch. Deployership reads it with the GitHub contents API. It is **self-reported**: the receipts show it as "says the builder", and it never changes a tier or a number.

```json
{
  "deployership": 1,
  "name": "Handy",
  "homepage": "https://handy.computer",
  "x": "cj_pais",
  "shipped": "2025-06-16",
  "sponsor": "https://github.com/sponsors/cjpais"
}
```
- `deployership` must be `1` (the spec version); otherwise the file is ignored.
- Every other field is optional: strings of 1 to 200 characters. `shipped` must be `YYYY-MM-DD`; `homepage` and `sponsor` must start with `https://`. Anything else is dropped.
- `sponsor` is the builder's own sponsor page. Links go straight to the builder; no money passes through Deployership.

---

## Sample index (`research/data/samples/`)

| File | What |
|---|---|
| homebrew-cask-catalog.trimmed.json | 5 real casks, including the disabled `muse` |
| homebrew-cask-handy.trimmed.json | per-cask endpoint with `analytics` |
| homebrew-analytics-cask-install-30d.trimmed.json | top 10 plus metadata |
| github-repo-handy.trimmed.json / github-release-latest-handy.trimmed.json / github-languages-handy.json | GitHub |
| itunes-lookup-whatsapp.trimmed.json / itunes-search-things.trimmed.json | App Store (note the iOS `kind`) |
| sparkle-appcast-gotemail.xml / sparkle-appcast-ticktick.head.xml | Sparkle feeds |
| local-infoplist-scan.json | 44 local apps (personal) |
| system-profiler-applications.trimmed.json | system_profiler JSON shape (personal; in `research/private/` since 2026-10-31) |
| chromium-fsa-blocklist-excerpt.txt | proof that /Applications is blocked |
