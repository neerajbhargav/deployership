# Supabase: accounts and storage

Slices 3 and 4 run on Supabase (Postgres with RLS, Auth). Today it runs **locally only**. The hosted project is an owner step, and it goes in Neeraj's **personal** Supabase account, never a Landair one.

## Run it locally
Needs Docker Desktop running.

```sh
export PATH="/opt/homebrew/bin:$PATH"
npm ci
npm run db:start            # npx supabase@2.122.0 start; applies supabase/migrations
npx -y supabase@2.122.0 status -o env   # the local URL and keys
```

Write `.env.local` (gitignored) from that output:

```
NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:54321
NEXT_PUBLIC_SUPABASE_ANON_KEY=<ANON_KEY>
SUPABASE_SERVICE_ROLE_KEY=<SERVICE_ROLE_KEY>
MAILPIT_URL=http://127.0.0.1:54324
# Optional: GITHUB_TOKEN=<fine-grained, public read-only>, for pledge checks (5,000 GitHub calls an hour instead of 60)
```

Then `npx next dev --webpack -p 3112`. Sign-in emails land in the mail catcher at http://127.0.0.1:54324. Stop with `npm run db:stop`. `npm run db:reset` rebuilds the database from the migrations and deletes local data.

Checks:
- `npm test`: unit tests, no stack needed.
- `npm run test:db`: RLS tests against the local database (anon and a second user can't read or write what they shouldn't).
- `BASE_URL=http://localhost:3112 npm run test:db`: also the end-to-end flows through the running app: magic link through the mail catcher, a public idea card with a hidden title, the 1-minute pledge (about 70 s, real calls to example.com and the GitHub API), and a removed card answering 410.

## What is stored
| Table | Holds | Who can read | Who can write |
|---|---|---|---|
| `ideas` | The idea tracker | The owner | The owner |
| `votes` | "I'd use this", one per account, with optional problem, workaround, testing and beta email | The voter and the idea's owner | The voter, only on a published idea that isn't theirs |
| `pledges` | A ship date per idea, then its outcome and evidence | The owner | The owner pledges or withdraws before the deadline; only the server writes the outcome |
| `claims` | A shipped card's verified owner and its removal | The claimant | Only the server creates a claim (after GitHub confirms); the claimant sets or clears `removed_at` |

Strangers never read a table. They get two functions: `idea_card(id)` returns a published idea with the title masked when hidden and no chat title or notes; `removed_cards()` returns removed card slugs. Truncate and column writes outside the grants are revoked.

Server-only writes use `SUPABASE_SERVICE_ROLE_KEY` (`lib/supabase/admin.ts`). Never expose it to the browser or put it in a `NEXT_PUBLIC_` variable.

## Removal is honored everywhere
`proxy.ts` answers 410 for `/p/<slug>`, `/p/<slug>.md`, `/badge/<slug>.svg` and the share image when the builder removed the card. Any other code that shows a shipped card calls `isRemoved(slug)` or `removedSlugs()` from `lib/claims.ts` first. If the database can't be reached, cards show (fail open) and the error is logged.

## Owner steps: GitHub sign-in (needed to claim cards)
GitHub sign-in can't be tested without an OAuth app. Email sign-in works without it.

1. On GitHub as `neerajbhargav`: Settings, Developer settings, OAuth Apps, New OAuth App.
   - Homepage URL: `http://localhost:3112` (local) or the production domain.
   - Authorization callback URL: `http://127.0.0.1:54321/auth/v1/callback` (local) or `https://<project-ref>.supabase.co/auth/v1/callback` (hosted). One app per environment.
2. Copy the client ID and generate a client secret. Put them in `supabase/.env` (gitignored by `.env*`), never in `config.toml`:
   ```
   GITHUB_CLIENT_ID=...
   GITHUB_SECRET=...
   ```
3. `npm run db:stop && npm run db:start`.
4. Check: sign in with GitHub at `/auth/sign-in`, then open `/auth/claim/<slug>` for a repo you own and claim it.

Not verified yet: the claim reads `permissions.admin` from `GET /repos/{owner}/{repo}` with the user's own token (Supabase's default `user:email` scope). For an organization that restricts OAuth apps, GitHub may hide that permission; the GitHub issue link stays as the fallback.

## Owner steps: the hosted project
1. Create a project in the **personal** Supabase account. Note the project ref and region.
2. `npx -y supabase@2.122.0 link --project-ref <ref>`, then `npx -y supabase@2.122.0 db push` to apply `supabase/migrations`.
3. Auth settings in the dashboard:
   - Site URL: the production domain. Redirect URLs: `https://<domain>/**`.
   - Email templates: paste `supabase/templates/magic_link.html` into both "Magic Link" and "Confirm signup".
   - Custom SMTP: the built-in sender allows only a few emails an hour. Use a sender on the product's own domain.
   - GitHub provider: the hosted OAuth app's ID and secret (step above).
4. Vercel env: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, optional `GITHUB_TOKEN`.
5. Check: run the steps under "Run it locally" against a preview deployment with `BASE_URL` set.
