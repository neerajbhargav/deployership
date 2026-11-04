# Wanted board rules

The Wanted board shows the paid apps that opted-in, scanned Macs run, times each app's price. These rules come before any code that counts (DECISIONS.md #36). Status: proposed by lane G on 2026-10-31, for Neeraj to confirm.

A Wanted card says one thing: **a paid app seen on N opted-in scanned Macs × its price = estimated spend on that app.** It never says an alternative should be built. It never says an open-source app already covers the job. It lists only what the data shows.

## 1. What a contribution is
- A contribution is the list of **paid-app tokens** (Homebrew cask tokens) matched in one pasted `system_profiler` scan. Nothing else leaves the browser: not the paste, not app names that did not match, not apps without a Wanted price, not the other counts on the Your Mac card.
- The option on the Your Mac result is **unchecked** by default. Checking it adds the list. Unchecking it removes the list.
- **Only scans count.** Apps picked by hand never reach the board: the option shows only for a pasted scan, and the server refuses any contribution whose source is not `scan`. Observed installs and hand-picked apps stay apart (DECISIONS.md #36).
- Limit stated on the board: the scan is read in the browser, so the server cannot prove a list came from a scan. Rules 2 and 3 limit what a false list can do.

## 2. Dedupe: one count per Mac
- **One contribution per account.** The table key is the account. A new scan from the same account replaces the earlier list; it never adds to it. So a Mac, or a person with several Macs, counts once.
- Inside a contribution each token counts once (the database refuses repeats).
- A Mac counts toward an app when the account's latest list includes that app.

## 3. Anti-abuse
- **Sign-in required** (GitHub or email, Supabase Auth). The account is never shown and never leaves the database. Public reads get only the totals in rule 4.
- **A fixed allowlist.** The server accepts only tokens with a Wanted price on file (rule 6), at most 20, each once. Anything else is refused. There is no free text.
- **Server-only writes.** No browser can write the table. The server checks the sign-in, the source and the allowlist, then saves. The owner can read and delete only their own list.
- **Withdraw any time.** Unchecking, or "Remove" on `/wanted/mine`, deletes the list at once. Deleting the account deletes it too.
- Accepted risk: many accounts made by one person. The minimum in rule 4 and the batch release make a small number of fake accounts invisible. A large wave can still move counts. Upgrade path, when it happens: count only accounts older than 24 hours, or only GitHub accounts.

## 4. Minimum Macs and batch release (no one Mac is singled out)
- **A Wanted card shows only when at least 10 opted-in Macs run the app.** Below 10, the app is not shown and its count is not published anywhere.
- **Counts move in batches of 10.** The public numbers are computed over the first `floor(total / 10) × 10` contributions, ordered by when each was saved. One new contribution does not change any public number until nine more arrive. So a person who watches the board before and after a friend contributes learns only something about a group of 10 Macs, not about one.
- Every card shows its denominator: "seen on N of M opted-in scanned Macs". M is the released total (a multiple of 10). It is not a count of all Macs.
- Residual risk, accepted: a withdrawal shifts the batch boundary by one contribution. Someone who knows exactly who withdrew, and when, could learn a little about two Macs. The 10-Mac minimum still applies to every published count.

## 5. The dollar figure
- **Estimated spend = N Macs × the app's year-one price.** Label: "Estimated spend, year one". An estimate of spend on that app, never demand for an alternative.
- Its assumptions are on the card back, one tap away:
  - a Mac running the app counts as one paid plan at list price;
  - trials, work licenses, family plans, discounts and taxes are not seen;
  - opted-in scans are not a sample of all Macs.
- Exact beats round: "$4,788", not "about $5K". It is never added to replacement spend, rebuild cost or a market valuation (DECISIONS.md #33).

## 6. Prices: no receipt, no card
- A price comes only from the **official vendor pricing page** or the **Mac App Store price from the iTunes lookup API**. Each entry stores the page URL, the plan and period, and `fetched_at`. Nobody estimates a price.
- **Paid means no free plan.** An app counts only when its pricing page offers no free plan for the Mac app (a time-limited trial is not a free plan). Slack, Notion and Figma were left out on 2026-11-01 because each has a free plan, so a Mac running them says nothing about spend.
- **List price, not a sale.** Where the page shows a sale or a first-year promotion next to the regular price, the regular price is used and the sale is noted.
- **Year-one price** = the cheapest plan for one person or one Mac: the yearly price (a monthly price billed yearly × 12), or a one-time license price. US dollars, before tax.
- **Aimed at big-company subscription software** (PRODUCT.md piece 4), not small indie apps.
- Stored in `data/prices.json` in the `Price` shape from `lib/mac.ts`, under the key `wanted:<cask token>`. The prefix keeps Wanted prices out of the Your Mac replacement-spend line: there a key means "the cheapest paid alternative to this free app", and cask tokens never contain a colon. In a `wanted:` entry, `alternative` names the app's own plan.

### Prices on file (read 2026-11-01 02:06 to 02:08 UTC, from a US address)
Each was read twice: by a headless browser with an empty profile (01:50 to 02:04 UTC), then again in a second browser for the stored `fetched_at`.

| Cask | Plan | As printed | Year one | Free plan |
|---|---|---|---|---|
| `1password` | Individual | $3.99 a month, billed yearly (regular; a first-year promotion shows $2.99) | $47.88 | No, a 14-day trial |
| `parallels` | Standard Edition | $99.99 a year (list; the page showed a 45% sale at $54.99) | $99.99 | No |
| `setapp` | Mac, 1 Mac | $8.99 a month, billed yearly ("$107.88 + tax") | $107.88 | No, a 7-day trial |
| `sketch` | Mac-only license | $120 per seat, one time, with a year of updates | $120.00 | No, a 30-day trial |
| `superhuman` | Mail Starter | $25 per member a month, billed annually | $300.00 | No free Mail plan |

Not on file:
- CleanMyMac: the store page answered with a bot check, and the product page prints only "Starting at $3.33/month" with no plan or period. No price, so no card.
- Microsoft 365 and Adobe Creative Cloud apps: not in the cask index, so a scan can't match them yet.
- Free-plan apps (Slack, Notion, Figma, Dropbox, Zoom and similar): see "Paid means no free plan".

## 7. Bounty claimed (a milestone, never money)
- A builder whose shipped card is claimed (lane C's `claims`, still held, not removed) can link that card to a Wanted card that is on the board.
- The builder's card gets a **Bounty claimed** milestone when the card shows an OSI license on GitHub. The milestone is re-checked against the card's current evidence every time it is shown.
- The link is the builder's own statement. The Wanted card lists linked cards as "linked by its builder" and never says the app covers the same job.
- **No money is involved in any form**: no payment, no reward, no tip, no escrow. "Bounty" is the name of the milestone. Pages say so.
