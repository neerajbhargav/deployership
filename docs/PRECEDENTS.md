# Precedents and competitor teardown

Research date: 2026-10-30. Screenshots in `research/precedents/<slug>.jpg` (homepage, first viewport, taken that day).
Rule for this doc: every number is quoted from the linked page. If a number is not here, it was not stated on a source. Nothing below is an estimate of ours.

Deployership in one line (for comparison): import the ideas from your AI chats as an Unshipped card, then, when something ships (or for apps you use), match it to public evidence (Homebrew installs, GitHub releases, App Store update dates), and mint a 3D metal/holo card per app and per builder with an earned tier, a $ figure with receipts, and a QR to a live proof page. Celebrate small builders; reward open source; free, no paid placement.

---

## 1. Closest concept competitors

### SHIPPED club (shipped.vc) — CLOSEST. Read this one carefully.
- Screenshot: `research/precedents/shipped-vc.jpg`
- What it is: "A FREE CLUB FOR BUILDERS. Only people who ship get in. Your record is the door: apps in the stores, sites that are live — counted by Apple, Google Play, and GitHub, not by you." Members join a Telegram group. https://shipped.vc/
- Who / when: not stated on the site. Its "wall" lists 26 live products, all from one member, "Boongshaka" (a Korean studio, project82 package names), which also lists shipped.vc itself as one of its products. So it appears to be built by that studio. Launch date not stated.
- Traction (stated on homepage, 2026-10-30): "1 members", "6 launched · 30 days", "0 insights · this week", "26 live products from 1 member". It is brand new and effectively empty.
- Mechanics (from the spec https://shipped.vc/spec):
  - `shipped.json` at `https://yourdomain/shipped.json` (or `/.well-known/shipped.json`) is the account. Fields: `name`, `apple` (developer IDs), `play`, `play_dev`, `web`, `retired`, `files`, `telegram`, `github`.
  - Verification: Apple Lookup API (live count, first release, last update; storefronts US then KR); Play listing 200/404 + "Updated on"; web URL final 2xx = live; Wayback first capture as "a domain observation, not a verified launch date"; retired only counted if actually down.
  - "What is not on the record: Followers. Self-reported revenue. Screenshots. Any date you type into the file."
  - Strong quote worth knowing: "across the builders we studied, self-reported revenue ran 1.6 to 5.6 times the payment-verified figure" (their claim, method not shown).
  - Badge: `<img src="https://<site>/badge/yourdomain">`, "Five colors, one rule: the lamp is on while the stores say you shipped in the last 30 days. It never turns grey." `?live=1`, `?theme=dark`. Click lands on homepage with your record on top.
  - Membership is computed: ≥1 live product AND store/GitHub activity in last 30 days. Plus one 200-char "insight" per week or you are removed after 14 days.
  - Public API: `GET /api/record/<domain>`, `GET /api/record/apple/<developerId>`, `schema: "shipped/1"`, CORS open, 1h edge cache.
- What it gets right: "nothing self-reported" stance; computed tiers; badge-as-distribution loop (embed links back); open JSON API; honest "retired" handling.
- What it gets wrong (for growth): the product is a gated Telegram club with homework (weekly insight or eviction). Nothing for normal users. No share artifact designed for X (a 24px footer badge, not a card). No $ figure. No celebration of builders who never sign up. Web products only count with a GitHub repo. Mobile-store centric (Apple iOS/Play); no Homebrew or Mac-app signal.
- How Deployership differs: Deployership is consumer-first (scan your Mac, see your apps' cards) and celebration-first (cards for builders who never signed up), with a share artifact built for X (3D card + tilt video) and a $ figure. SHIPPED is builder-first and gatekeeping.
- What it means: the "verify shipping from third-party sources, never self-report" idea is now taken by someone, but executed as a club with 1 member. It validates the evidence model and gives Deployership a reference spec. Do NOT position as "proof you shipped" alone; that is SHIPPED's line. Position on the card + the $ figure + the user-side scan. Consider being compatible: reading a builder's `shipped.json` as one more evidence source would be cheap and friendly.

### Shipped (shipped.tools)
- Screenshot: `research/precedents/shipped-tools.jpg`
- What it is: "Track the side projects you actually ship. Shipped is your private HQ for every experiment, launch, and weekend build... and share what you're building with the world." Public projects and public ideas sections. Sign in with GitHub. https://shipped.tools/
- Who / when / traction: not stated.
- Mechanics: project HQ with statuses ("Launched"), public ideas board.
- Gets wrong: self-reported; no verification; no share artifact.
- Differs: it is basically "Unshipped as a private tracker". Overlaps the idea-tracker angle only. Note the name collision with "Shipped".

### InventList (inventlist.com)
- Screenshot: `research/precedents/inventlist.jpg`
- What it is: "A home for indie builders. Where showing up is celebrated, not measured." Ships (progress logs), Series/Stories, streaks/milestones, weekly hand-picked "What Shipped This Week" email. Explicitly "Not a launch platform... Not a review site." https://inventlist.com/about
- Earlier search result also mentions you can "earn a Verified Badge" from a maker profile (https://inventlist.com/about search snippet).
- Traction: not stated.
- Gets wrong: self-reported changelog; "celebrated, not measured" is the opposite of Deployership's "earned by evidence".
- Steal: the weekly hand-picked roundup, streaks/milestones as reasons to come back.

### Maker Launches (makerlaunches.com)
- Screenshot: `research/precedents/makerlaunches.jpg`
- What it is: weekly launch board "Ranked by community votes from makers. Votes cannot be bought." Separate "Billboard: paid placement" from $5. Shows Ahrefs DR per listing. "Launch receipts" record DR and referring domains after go-live. Free "AI answer check" (ChatGPT/Claude/Perplexity mention check). MCP endpoint `https://makerlaunches.com/mcp`. https://makerlaunches.com/
- Traction: top item this week had 3 votes (page, 2026-10-30), i.e. low engagement.
- Steal: the word "receipts"; separating paid placement from organic rank in plain sight; MCP connector so assistants can query the catalog.
- Gets wrong: list dominated by SEO calculator sites; votes are tiny; nothing to share.

### makerhandle (makerhandle.com)
- Screenshot: `research/precedents/makerhandle.jpg`
- What it is: link-in-bio for makers with verified revenue. "Paste your GitHub. See your page. We build it from your public profile and repos in a few seconds... Nothing is saved until you claim it." "Screenshots can be faked. makerhandle can't." Connect Stripe, Paddle, Lemon Squeezy, Gumroad, RevenueCat, Buy Me a Coffee or Shopify, read-only. Public revenue leaderboard. "Honest statuses: Active, building, coming soon, acquired, on hold, discontinued." Free (5 projects) or $20/year. https://makerhandle.com/
- Traction: page says "Maker #15 is up next" (2026-10-30), i.e. ~14 makers. Recent pages include cleaning companies and an SAP partner, so it is drifting into generic link-in-bio spam.
- It markets itself as the Bento/Polywork replacement (https://makerhandle.com/compare/bento, https://makerhandle.com/compare/polywork).
- Steal: "build from public data, nothing saved until you claim it" (exactly the unclaimed-card flow); honest statuses including discontinued; read-only revenue keys.
- Gets wrong: it is a profile page (the thing that died at Polywork/Read.cv/Bento); no share artifact; low traction.

### GitFC (gitfc.vercel.app)
- Screenshot: `research/precedents/gitfc.jpg`
- What it is: "Generate authentic EA FC & FIFA-style trading cards from your public GitHub commits, PRs, stars, and language diversity." 8 attributes, OVR rating, "3D Holographic Export", rarity tiers, HD PNG for README, OG preview links. "100% CLIENT-SIDE READ-ONLY". https://gitfc.vercel.app/
- Traction: "Join 413 developers who generated cards" (page, seen 2026-10-30 in search snippet).
- Lesson: a holographic stat card from GitHub activity alone did not take off. Stats are vanity (commits/stars), there is no external proof and nothing for the viewer. Deployership's card must carry evidence a stranger cares about (people use this, it is alive, here is the receipt).

### vibecuterie (vibecuterie.com)
- Screenshot: `research/precedents/vibecuterie.jpg`
- What it is: "snack on the internet's best. discover & rate vibe coded projects." Swipe through random projects shown live in an iframe, up/down votes, comments, creators can claim pages (Reddit launch post https://www.reddit.com/r/vibecoding/comments/1rlo68g/built_a_place_to_showcase_discover_and_rate_vibe).
- Traction: "37 projects since soft launching a week ago" (same Reddit post).
- Steal: outreach so creators claim their auto-made page; showing the live thing, not a screenshot.

### VibeKing (vibeking.fun) + uptime study
- Screenshot: `research/precedents/vibeking.jpg`
- What it is: "Discover What People Are Building" directory of vibe-coded products that pings every listing.
- Study (https://dev.to/codelong888/we-ping-2587-vibe-coded-apps-every-6-hours-the-ai-apps-die-fast-narrative-isnt-holding-up-1jo5, Aug 15 2026): "Of 2,587 approved products: Live 2,408 (93.1%), At risk 178 (6.9%), Confirmed dead 0". Caveat the author states: only catalogued, visible products; deaths before cataloguing are not in the denominator.
- Lesson for Deployership: uptime alone is a weak signal (almost everything listed is "up"). Use release recency and real installs, not just HTTP 200.

### VibeCoded Index (vibecodedindex.com)
- Screenshot: `research/precedents/vibecodedindex.jpg`
- Page title on 2026-10-30: "Websites built with Lovable: 1,843,000 sites, 341,900 real apps". The Oct 8 version said "1,836,173 Lovable websites found on their own domain... 340,943 work like a real app, about 19% of those sorted... 71,539 apps take payments" (https://vibecodedindex.com/websites-built-with-lovable/).
- Business: sells the list as spreadsheets (lead gen).
- Use: launch-hook stat. "Of ~1.8M Lovable sites on their own domain, ~19% work like real apps."

---

## 2. Verification-as-product

### TrustMRR (trustmrr.com) — the playbook
- Screenshots: `research/precedents/trustmrr.jpg`, `research/precedents/trustmrr-stats.jpg`
- What it is: database of startup revenue verified via read-only payment API keys; became a startup marketplace. Now titled "Buy and Sell SaaS Startups".
- Origin story (https://newsletter.marclou.com/p/i-made-an-app-in-24-hours-and-20-378-the-next-day): Pieter Levels tweeted that people share fake MRR screenshots; Marc Lou "opened Cursor and said, 'build this.'" First version: "one headline, two buttons (one for adding a startup, one for searching), and a leaderboard". Launched by quote-tweeting Pieter: "3,000+ likes, 2M+ views". Ad slots sold out in 3 days: "$20,378".
- Later (https://newsletter.marclou.com/p/i-ve-made-3m-with-my-36-startups, Sep 8 2026): "I launched TrustMRR on October 30th, 2025. 24 hours later, it was making $20,000/month in ad placements. I vibe-coded the platform in 6 hours. The hype died the next month... After 10 failures, the startup marketplace took off in January 2026... 200K people visit the site every month... I've made almost $400,000."
- /stats (https://trustmrr.com/stats): "$1,945,847,912 verified revenue across 69M transactions"; 67.8% of startups at $0–1k; "Revenue outpaced followers in 78% of cases... r=0.06 n=356".
- About (https://trustmrr.com/about, snapshot Sep 24 2026): "startups for sale 3,000+", "acquisitions in 365 days 175".
- Lessons: (1) launch by quote-tweeting an existing argument; (2) v1 can be tiny; (3) the launch hype dies in a month, so plan the second act (for Deployership: weekly drops + milestone cards). (4) The money came from ads and a marketplace; both are ruled out here (no money through the product). Deployership stays free.

---

## 3. Directories (the crowded layer)

### Macapp Supply (macapp.supply)
- Screenshot: `research/precedents/macapp-supply.jpg`
- "A curated shelf of beautifully designed macOS apps." Hand-reviewed; rejects web-only, iOS-only, low-effort pages (https://macapp.supply/guidelines). Started July 2026 per the maker's daily.dev post (https://daily.dev/posts/i-built-a-small-curated-directory-for-beautiful-macos-apps-amwpwdz7p, 17 upvotes).
- Sponsor (https://macapp.supply/sponsor): "$100 / 30 days" hero spot, premium badge, newsletter mention, via Polar.
- Directory listing site says DR 23 (https://launchranked.com/directories/for/mac-apps).
- Steal: the Dock-like visual shelf (praised in https://thatappleguide.com/articles/i-found-a-website-that-only-lists-beautifully-designed-mac-apps). Avoid: paid hero spot (kills trust in ranking).

### TryMacApps (trymacapps.com)
- Screenshot: `research/precedents/trymacapps.jpg`
- "Discover genuinely useful, beautifully built Mac apps shared by developers and makers." Dozens of apps "Added today" on 2026-10-30 (homepage), most "Paid", many notch/AI-limit clones.
- TrustMRR page (https://trustmrr.com/startup/trymacapps): "All-time revenue $278", "Founded July 2026", "~1,232 users", founder Mohit Vaswani "9,053 followers on X".
- Lesson: a Mac directory with a 9K-follower founder made $278. Directories do not win on their own.

### Awesome Mac Apps (awesomemac.dev)
- Screenshot: `research/precedents/awesomemac.jpg`
- "1,404 hand-picked macOS apps across 64 categories. Filter by open source, free, App Store, or native, and see which projects are actively maintained." "A dot means open source and updated in the last 90 days." GitHub stars "updated Oct 24, 2026" (https://awesomemac.dev/).
- This is the nearest existing "is it alive" signal for Mac apps (one dot, GitHub-only). Deployership goes further: Homebrew installs, App Store dates, tiers, receipts, personal scan.
- Upstream lists: jaywcjlove/awesome-mac "114k+" stars, serhii-londar/open-source-mac-os-apps "50k+" (https://github.com/macnative/awesome-mac-launch-platforms).

### OpenAlternative (openalternative.co)
- Screenshot: `research/precedents/openalternative.jpg`
- Directory of open-source alternatives to proprietary software, by Piotr Kulpinski.
- Numbers: "crossing 1 million unique visitors" and "$57,361 in gross revenue" in 2025, "$6k MRR" by Dec 2025 (https://kulpinski.dev/posts/2025-year-in-review/). Launch "hit 100k visitors in the first week" (same post). "I got picked up by some big account on X and other socials and it snowballed" (https://www.indiehackers.com/post/tech/doubling-down-on-directories-to-hit-13k-mo-2KasH9NLK3ehlTL9GeGO). Advertise page: "Reach 220,000 monthly visitors", "Monthly pageviews 900K", ads "$147/month" Silver, "$297/month" Gold (https://openalternative.co/advertise).
- He sells the codebase (Dirstarter) because of copycats: "183 customers so far, generating ~$5K/month" (https://ebizfacts.com/piotr-kulpinski-dirstarter-5k-month-selling-code-boilerplate/).
- Lessons: (1) "open-source alternative to X" pages are the SEO engine; Deployership's Wanted cards and app pages can use the same intent. (2) Copycats arrive fast.

### SaaSHub product graveyard (saashub.com/product-graveyard)
- Screenshot: `research/precedents/saashub-graveyard.jpg`
- "Notable shutdowns" plus "Newest shutdowns first, including the small products that quietly went offline", each with alternatives.
- HN thread by SaaSHub's founder (https://news.ycombinator.com/item?id=50204125): "Median product 'lifespan' has fallen from ~4y down to ~1.5y... hovering around 4y for quite some time. However, there's a sharp decline in 2026". 86 points.
- Use: the core launch stat for the "which of your apps are fading" hook.

### AlternativeTo (alternativeto.net)
- Screenshot: `research/precedents/alternativeto.jpg`
- "Crowdsourced software recommendations." The incumbent for "X alternatives" search intent; crowd likes, not evidence. Deployership should not compete on breadth.

---

## 4. $ calculators and valuation anchors

### How Much Is My Side Project Worth (levelsio)
- Screenshot: `research/precedents/levelsio-sideproject-worth.jpg`
- Inputs: revenue, costs, hours/week, hourly rate, growth, type of site. Output: "Your side project is worth $0" with a "Tweet this" button directly under the number. https://howmuchismysideprojectworth.com/
- Steal: the share button sits right under the figure. Avoid: self-reported inputs (that is the exact fake-number problem TrustMRR was built against).

### Acquire.com multiples
- "Confirmed SaaS profit multiples averaged in the low-to-mid 4x range" (Jan 2026 report, https://blog.acquire.com/acquire-com-biannual-acquisition-multiples-report-jan-2026). Range example from 2024 report: "as little as 0.63x and others as much as 34x TTM profit" (https://blog.acquire.com/acquire-biannual-acquisition-multiples-report-2024/).
- Use only for the opt-in "market value" figure, shown as a range with the method on the card back.

### COCOMO / rebuild cost anchor
- Harvard Business School "The Value of Open Source Software" values packages via labor replacement cost using COCOMO II (https://www.hbs.edu/ris/Publication%20Files/24-038_51f8444f-502c-4139-8bf2-56eb4b65c58a.pdf). Gives academic cover for "rebuild cost" on cards.

---

## 5. Share-card virality (sourced only)

- **Vercel Ship 2024 badge**: built in React Three Fiber; goal stated as "we wanted a highly shareable element that rewards the user for signing up and makes it worth their time" (https://vercel.com/blog/building-an-interactive-3d-event-badge-with-react-three-fiber). No share numbers published.
- **Supabase Launch Week tickets**: LW5 (Aug 2022) "generated over 3000 virtual tickets", built from Vercel's Virtual Event Starter Kit, plus a "Golden Ticket mechanic" with swag for lucky winners (https://github.com/supabase/supabase/blob/master/apps/www/_blog/2022-08-19-launch-week-5-community-day.mdx). LW8 made every ticket a star in a live 3D constellation (https://github.com/supabase/supabase/blob/master/apps/www/_blog/2023-08-04-interactive-constellation-threejs-react-three-fiber.mdx). Steal: golden/rare ticket randomness; a collective visual made of everyone's cards.
- **GitHub Unwrapped (Remotion)**: 2023 edition "Over a 100,000 videos were generated, 25% more compared to the previous year"; also a still card sized for Instagram stories (https://www.mariapav.com/work/github). Code is open: https://github.com/remotion-dev/github-unwrapped (Vite + Remotion + AWS Lambda). Steal: per-user video render + a still story card.
- **Spotify Wrapped 2025**: "over 200 million engaged users within the first 24 hours" and "shared more than 500 million times... includes native shares from within the app, as well as screenshots and downloads" (https://techcrunch.com/2025/12/04/spotify-says-wrapped-2025-is-its-biggest-yet-with-200m-users-in-its-first-day); 575M shares within 65 hours (https://variety.com/2025/music/news/spotify-wrapped-breaks-own-record-250-million-engagements-1236603493). Each card has a "Share this story" button (https://www.tandfonline.com/doi/full/10.1080/09589236.2024.2433674). Steal: one share button per card; screenshots count as shares, so design for screenshots.
- **daily.dev DevCard**: no sourced numbers found in this pass. UNVERIFIED, skip.

---

## 6. Name collisions: "Shelflife" / "ShelfLife" (history: the working name before Deployership)

- **Shelflife (shelflife.ai)**: grocery expiration-date tracking, Techstars 2026, won Groceryshop 2026 Startup Pitch Competition (https://www.techstars.com/blog/startup-spotlight/shelflife-wins-the-groceryshop-2026-startup-pitch-competition). PitchBook lists a $200K accelerator deal (https://pitchbook.com/profiles/company/616309-39).
- **ShelfLife: Social Book Tracker** by Fisherbird Software, "export a gorgeous shelf card to Instagram, Messages, and more", 1K+ downloads, updated Oct 6 2026 (https://play.google.com/store/apps/details?id=com.fisherbirdsoftware.shelflife; https://www.fisherbirdsoftware.com/apps; theshelflifeapp.com). Closest semantic overlap: a "shelf" + "shareable shelf card", for books.
- **ShelfLife - Stop Food Waste** iOS app, theshelflife.app (https://apps.apple.com/us/app/shelflife-stop-food-waste/id6758064761).
- **ShelfLife: Expiry Date Tracker** Shopify app, launched Aug 28 2026 (https://apps.shopify.com/shelflife).
- Also a sneaker marketplace "Shelf Life" (shopshelflife.com) and a food-waste app in Tracxn.
- Implications: "shelflife" search on X and Google is crowded with food/expiry meaning, which actually reinforces the pun (how long an app lasts). It will be hard to own the bare word in search; use a qualified handle and domain (e.g. "Shelflife for apps", or a .dev/.so domain) and lean on the card URL as the brand surface. No other software-discovery or developer product named Shelflife was found. Trademark: not checked (not legal advice); the grocery company and the book app are in different classes but the book app's "shelf card" feature is adjacent.
- "Shipped" is also taken several times: shipped.club (Next.js boilerplate, "Loved by 330 indie founders"), shipped.tools, shipped.vc. Avoid "Shipped".

---

## 7. Context articles (launch hooks)

- The Atlantic, "Vibe Coders Are Clogging Up the App Store" (Oct 28 2026): MIT economist Mert Demirer: "No one is really using them." ~260 new mobile games with "shelf" in the name released in 2026, up from 106 in 2025 and 27 the year before (https://theatlantic.com/technology/2026/10/vibe-coders-are-clogging-app-store-slop/689150).
- Wired (May 7 2026): of 5,000 AI-coded apps publicly accessible, "close to 2,000" appeared to expose private data (https://www.wired.com/story/thousands-of-vibe-coded-apps-expose-corporate-and-personal-data-on-the-open-web/).
- Lovable (Sep 15 2026): "more than 70 million projects" created since Nov 2024 (https://lovable.dev/blog/salesforce-partnership).
- SaaSHub median lifespan ~4y → ~1.5y (HN link above).

---

## 8. Comparison table

| Product | What it verifies | Share artifact | $ figure? | Open-source reward? | How Deployership differs |
|---|---|---|---|---|---|
| SHIPPED (shipped.vc) | App Store/Play/web live + last update, GitHub push, Wayback first seen | 24px footer badge with lamp | No (explicitly refuses revenue) | No | Consumer scan + cards for unclaimed builders + X-native card/video + $ with receipts; Mac/Homebrew data |
| Shipped (shipped.tools) | Nothing (self-reported) | Public project list | No | No | Evidence, not self-report |
| InventList | Nothing measured ("celebrated, not measured"); some verified badge | Ship stream, weekly email | No | No | Earned tiers from third-party data |
| Maker Launches | Ahrefs DR, referring domains, AI-answer mentions | None | No | No | Usage/liveness evidence, not SEO metrics; no paid placement |
| makerhandle | Payment-provider revenue (read-only) | Link-in-bio page | Revenue | No | Card not profile; works without builder signup; non-revenue evidence |
| GitFC | GitHub activity stats (not proof of use) | Holo FIFA-style card PNG | No | No | Evidence of real users and liveness, not commit counts |
| vibecuterie | Loads in iframe (review) | None | No | No | Evidence + card |
| VibeKing | HTTP uptime every 6h | None | No | No | Release recency + installs, not just 200 OK |
| TrustMRR | Payment-provider revenue | Leaderboard rank, startup page | Revenue, sale price | No | Free; non-revenue evidence; open-source first |
| Macapp Supply / TryMacApps | Human taste review | None | No | No | Evidence-ranked, not taste or paid hero |
| awesomemac.dev | GitHub stars + "updated in last 90 days" dot | None | No | Filter only | Multi-source receipts, personal scan, cards |
| OpenAlternative | Curation + GitHub stats | None | No | It is all OSS | Per-builder celebration, earned tiers, $ given away |
| levelsio calculator | Nothing (self-input) | "Tweet this" button | Yes, self-reported | No | Computed from public data with receipts |

---

## 9. Gaps nobody fills

1. **The user side.** Every product above is for builders listing themselves. Nobody starts from "the apps on *my* Mac" and turns that into a card. That is Deployership's distribution: normal Mac users, not just makers.
2. **Cards for builders who never signed up.** makerhandle and vibecuterie auto-build pages, but nobody publishes a celebratory artifact *about* a builder and hands it to them.
3. **A share artifact designed for X with evidence on it.** GitFC has the card, SHIPPED has the evidence, levelsio has the share button under a number. Nobody combines a beautiful card + receipts + a $ figure.
4. **Homebrew install analytics as a public credibility signal.** None of the competitors use it. It is free, public, and hard to fake for Mac apps.
5. **Rewarding open source specifically.** OpenAlternative lists OSS but does not rank or celebrate builders by value given away. No one prints "$X of software given away".
6. **Evidence that can decay.** Only SHIPPED's lamp goes out. Cards that fade or retire when an app goes stale are rare and make the credential worth something.

## 10. Mechanics to steal

- **From SHIPPED**: "nothing self-reported" rule; computed tiers; badge embed that links back with `?from=`; public JSON API with a schema version; treat Wayback first-capture as an observation, not a launch date; honest `retired`. Consider reading `shipped.json` as an extra evidence source.
- **From TrustMRR**: launch by quote-tweeting an existing argument; tiny v1 (headline, search, leaderboard); plan the second act within 30 days.
- **From makerhandle**: build from public data, "nothing is saved until you claim it"; honest statuses including discontinued and acquired.
- **From Maker Launches**: the word "receipts"; keep any paid surface visibly separate from rank (Deployership: no paid surface at all).
- **From GitHub Unwrapped / Spotify Wrapped**: per-user video + still story card; one share button per card; screenshots are shares, so design the still frame to look great as a screenshot.
- **From Supabase LW**: golden/rare randomness at launch; a collective visual made of everyone's cards.
- **From levelsio**: put the share button directly under the number.
- **From OpenAlternative**: "open-source alternative to X" pages as the SEO engine (Wanted cards).
- **From VibeKing's study**: do not rely on uptime; almost everything listed is "up".
- **Avoid**: paid hero spots (Macapp Supply $100), gated club homework (SHIPPED), profile pages with no reason to return (Polywork/Read.cv/Bento shutdowns), vanity stats without proof (GitFC: 413 users).

## 11. Neighbours found 2026-10-31 (one search each; not deep-checked)
- **CaskHub** (https://hunted.space/product/caskhub): native SwiftUI storefront on Homebrew with 30/90/365-day top charts; its maker says good indie Mac apps are "buried in Homebrew". Discovery only: no cards, no receipts. It is also on the Series 1 candidate list (alielsokary).
- **InstallKit** (https://www.blog.brightcoding.dev/2026/07/16/installkit-the-revolutionary-mac-setup-tool): one command scans installed packages and makes a shareable setup link. Setup sharing, not credibility.
- **Shiplog** (https://trustmrr.com/startup/shiplog): idea capture and recurring-thought tracking for indie devs. Overlaps the Unshipped side; manual entry, no import from AI chats, no cards.
- **OpenAlternative coverage check:** of the 38 Series 1 candidates with a solo maker and an X handle, OpenAlternative lists 5; one ("Buzz") is a different app with the same name. 4 usable: Handy, FluidVoice, LosslessCut, Sol. AlternativeTo blocks scripted requests (403) but loads in a normal browser.
