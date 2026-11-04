-- Accounts and storage (BUILD-PLAN.md Slices 3 and 4). RLS is on for every table from this first migration.
-- Public reads never touch a table directly: they go through the security definer functions at the end,
-- which return only what a stranger may see (a published idea, masked; a card's removed flag).

create schema if not exists private;
grant usage on schema private to authenticated;

-- ---------- Ideas: the tracker (~/ideas-board model). Private by default. ----------
create table public.ideas (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  title text not null check (char_length(btrim(title)) between 1 and 80),
  one_liner text check (char_length(one_liner) <= 140),
  problem text check (char_length(problem) <= 600),
  details text check (char_length(details) <= 4000),
  next_step text check (char_length(next_step) <= 280),
  stage text not null default 'proposed'
    check (stage in ('proposed', 'exploring', 'building', 'built', 'repo', 'deployed', 'parked', 'archived')),
  -- From an import: the chat it came from. Owner only, never on the public card.
  first_mentioned date check (first_mentioned >= '2022-11-30'),
  source_chat text check (char_length(source_chat) <= 120),
  chats int check (chats between 1 and 9999),
  has_code boolean not null default false,
  cause text check (cause in ('already_built', 'newer_idea', 'payments_or_login_wall', 'scope_grew', 'never_left_chat')),
  repo text check (repo ~ '^[A-Za-z0-9-]{1,39}/[A-Za-z0-9._-]{1,100}$'),
  live_url text check (live_url ~ '^https?://[^\s]+$' and char_length(live_url) <= 300),
  -- DECISIONS.md #38: a label, never a verified tier.
  provenance text not null default 'self_reported' check (provenance in ('self_reported', 'imported_history')),
  published boolean not null default false,
  hide_title boolean not null default false,
  created_at timestamptz not null default now()
);
create index ideas_user_id on public.ideas (user_id);

alter table public.ideas enable row level security;
revoke all on public.ideas from anon;
create policy "owner reads" on public.ideas for select to authenticated using (user_id = (select auth.uid()));
create policy "owner adds" on public.ideas for insert to authenticated with check (user_id = (select auth.uid()));
create policy "owner edits" on public.ideas for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "owner deletes" on public.ideas for delete to authenticated using (user_id = (select auth.uid()));

-- Helpers for other tables' policies. In `private`, so the Data API never exposes them.
create function private.idea_owner(p_idea uuid) returns uuid
language sql stable security definer set search_path = '' as $$
  select user_id from public.ideas where id = p_idea
$$;
-- A vote needs a published idea that is not the voter's own.
create function private.idea_votable(p_idea uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.ideas where id = p_idea and published and user_id <> (select auth.uid()))
$$;
revoke all on function private.idea_owner(uuid), private.idea_votable(uuid) from public;
grant execute on function private.idea_owner(uuid), private.idea_votable(uuid) to authenticated;

-- ---------- Votes: "I'd use this". Interest, never demand (DECISIONS.md #36). One per account. ----------
create table public.votes (
  idea_id uuid not null references public.ideas on delete cascade,
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  problem text check (char_length(problem) <= 600),
  workaround text check (char_length(workaround) <= 600),
  will_test boolean not null default false,
  beta_email text check (beta_email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' and char_length(beta_email) <= 254),
  created_at timestamptz not null default now(),
  primary key (idea_id, user_id)
);
create index votes_user_id on public.votes (user_id);

alter table public.votes enable row level security;
revoke all on public.votes from anon;
-- The voter sees their own vote; the idea's owner sees every answer on their idea. Nobody else.
create policy "voter or idea owner reads" on public.votes for select to authenticated
  using (user_id = (select auth.uid()) or private.idea_owner(idea_id) = (select auth.uid()));
create policy "voter adds" on public.votes for insert to authenticated
  with check (user_id = (select auth.uid()) and private.idea_votable(idea_id));
create policy "voter edits" on public.votes for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()) and private.idea_votable(idea_id));
create policy "voter withdraws" on public.votes for delete to authenticated using (user_id = (select auth.uid()));

-- ---------- Pledges: one ship date per idea. The outcome is written by the server from evidence. ----------
create table public.pledges (
  idea_id uuid primary key references public.ideas on delete cascade,
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  due_at timestamptz not null,
  -- Frozen at pledge time, so a later edit to the idea can't change what the deadline checks.
  repo text check (repo ~ '^[A-Za-z0-9-]{1,39}/[A-Za-z0-9._-]{1,100}$'),
  live_url text check (live_url ~ '^https?://[^\s]+$' and char_length(live_url) <= 300),
  created_at timestamptz not null default now(),
  outcome text check (outcome in ('shipped', 'not_shipped')),
  evidence jsonb, -- [{what, value, source_url, field, fetched_at}]
  evaluated_at timestamptz,
  check (repo is not null or live_url is not null),
  check (due_at > created_at)
);

alter table public.pledges enable row level security;
-- Owners may pledge and withdraw before the deadline. No updates: the date can't move, and only the
-- service role (which bypasses RLS) writes outcome and evidence.
revoke all on public.pledges from anon, authenticated;
grant select, delete on public.pledges to authenticated;
grant insert (idea_id, due_at, repo, live_url) on public.pledges to authenticated;
create policy "owner reads" on public.pledges for select to authenticated using (user_id = (select auth.uid()));
create policy "owner pledges" on public.pledges for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and private.idea_owner(idea_id) = (select auth.uid())
    and due_at > now() and due_at <= now() + interval '2 years'
  );
create policy "owner withdraws before the deadline" on public.pledges for delete to authenticated
  using (user_id = (select auth.uid()) and due_at > now());

-- ---------- Claims: a builder who proved GitHub ownership of a shipped card's repo. ----------
create table public.claims (
  slug text primary key check (slug ~ '^[a-z0-9][a-z0-9-]*$'),
  -- set null, not cascade: a removal must outlive the account that asked for it.
  user_id uuid references auth.users on delete set null,
  github_login text not null,
  repo text not null,
  permission text not null check (permission in ('owner', 'admin')),
  source_url text not null,
  checked_at timestamptz not null default now(),
  removed_at timestamptz
);

alter table public.claims enable row level security;
-- Only the server writes a claim, after checking GitHub. The claimant may only remove or restore the card.
revoke all on public.claims from anon, authenticated;
grant select on public.claims to authenticated;
grant update (removed_at) on public.claims to authenticated;
create policy "claimant reads" on public.claims for select to authenticated using (user_id = (select auth.uid()));
create policy "claimant removes or restores" on public.claims for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- ---------- Public reads ----------
-- A published idea as a stranger sees it: the title is null when hidden; source chat and notes never leave.
create function public.idea_card(p_id uuid)
returns table (
  id uuid, title text, one_liner text, problem text, stage text, first_mentioned date, chats int,
  has_code boolean, cause text, repo text, live_url text, provenance text, created_at timestamptz,
  interested bigint,
  pledge_due_at timestamptz, pledge_created_at timestamptz, pledge_repo text, pledge_live_url text,
  pledge_outcome text, pledge_evidence jsonb, pledge_evaluated_at timestamptz
)
language sql stable security definer set search_path = '' as $$
  select i.id, case when i.hide_title then null else i.title end, i.one_liner, i.problem, i.stage,
    i.first_mentioned, i.chats, i.has_code, i.cause, i.repo, i.live_url, i.provenance, i.created_at,
    (select count(*) from public.votes v where v.idea_id = i.id),
    p.due_at, p.created_at, p.repo, p.live_url, p.outcome, p.evidence, p.evaluated_at
  from public.ideas i left join public.pledges p on p.idea_id = i.id
  where i.id = p_id and i.published
$$;

-- Removed shipped cards. Public on purpose: every page, badge and image must honor a removal at once.
create function public.removed_cards() returns setof text
language sql stable security definer set search_path = '' as $$
  select slug from public.claims where removed_at is not null
$$;

-- Truncate skips RLS. No client ever needs it.
revoke truncate, references, trigger on public.ideas, public.votes from authenticated;

revoke all on function public.idea_card(uuid), public.removed_cards() from public;
grant execute on function public.idea_card(uuid), public.removed_cards() to anon, authenticated;
