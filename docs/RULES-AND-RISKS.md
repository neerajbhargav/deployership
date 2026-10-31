# Rules and risks

## Non-negotiable rules
- Every number has a receipt (source URL, field, fetched_at). No receipt, no number.
- Facts, not verdicts: "no release in 732 days", never "dead".
- No money through the product: no payments, ads, sponsors, paid placement, affiliate links, tips through us, crypto/NFTs. A fixed owner constraint. Sponsor links go straight to builders.
- Ideas are private by default; publishing is the owner's act; hide titles is one tap.
- Unclaimed cards: public-data figures only; visible claim/remove link; honor removals fast.
- No automated mass mentions; curated drops only.
- License hygiene: no GPL code copied in (simeydotme repos are GPL-3.0; prismo and the prabinpebam guilloche repo have no license).
- No personal data in the public repo (see the checklist below).

## Before the repo goes public
- `research/private/` stays gitignored (planning chat, Neeraj's real Mac scans).
- `research/data/samples/system-profiler-applications.trimmed.json` and DATA-SOURCES.md §4–§6 name apps from Neeraj's own Mac. Decide: keep (low risk) or swap for a neutral sample.
- `reference/unshipped-card-mockup.html` shows Neeraj's real idea names. Keep only if he is happy for them to be public.
- Grep for personal details before the first push: `grep -rniE 'stem opt|f-1|visa|landair|job (hunt|search)' --exclude-dir=private .`

## Risks and mitigations
| Risk | Mitigation |
|---|---|
| AI recall makes up ideas | Require a date and source chat title per idea; drop the rest; export upload and `npx` are the "accurate mode" |
| People don't want their ideas seen | Private by default, hide titles, publish per idea |
| A silly dollar figure gets quote-tweeted | Exclude vendor/generated code from scc, label ranges, test each method on ~50 known apps, method on the back |
| Looks like NFTs or a scam | Plain "free, nothing to buy", no wallets, no trading |
| Cards read as a gimmick (GitFC: 413 cards) | Evidence strangers care about, receipts, earned tiers |
| Small builders feel judged | Neutral facts, claim + respond + remove, celebrate first |
| Rewarding OSS clones hurts small paid builders | Wanted board targets big-company subscription software; indie paid apps show "support this builder" |
| Gaming metrics | Hard-to-fake signals (Homebrew installs, release history, uptime), not stars; one vote per account |
| Accounts mean personal data | Minimal fields, Supabase RLS on every table, delete-my-account |
| Holding payment keys (market value) | Restricted read-only keys, encrypted at rest, deletable, built last |
| v1 = everything is a big scope | Slices deploy on their own; a late slice slips without blocking launch |
| Hype dies after week one (TrustMRR pattern) | Pledges due Dec 31, milestone cards, weekly drops |
| shipped.vc overlaps on evidence | Pitch the lifecycle, cards for unclaimed builders, $ with receipts, OSS rewards; read `shipped.json` as an extra source |
| `scc` can't run on this Mac | Run it in GitHub Actions |
| Homebrew analytics undercount | Label as "Homebrew installs" and "at least", never "users" |
| GitHub rate limits | Authenticated token (5,000/hr), cache, precompute |
