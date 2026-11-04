-- Wanted board, Bounty claimed links and the opt-in market value (docs/WANTED-RULES.md, DECISIONS.md #23, #30, #33, #36).
-- Same pattern as the accounts migration: RLS on every table, strangers read only through security definer functions.

-- ---------- Wanted scans: one opted-in list of paid-app tokens per account. ----------
-- Cask tokens only, each once, 1 to 20. The server checks them against the price list before it writes.
create function private.cask_tokens_ok(t text[]) returns boolean
language sql immutable set search_path = '' as $$
  select cardinality(t) between 1 and 20
    and (select count(distinct x) = count(*) and bool_and(x ~ '^[a-z0-9][a-z0-9.-]{0,63}(@[a-z0-9.-]{1,32})?$') from unnest(t) as x)
$$;

create table public.wanted_scans (
  -- The account is the dedupe key: a new scan replaces the last one (rule 2). Never shown, never returned to strangers.
  user_id uuid primary key references auth.users on delete cascade,
  tokens text[] not null check (private.cask_tokens_ok(tokens)),
  saved_at timestamptz not null default now()
);

alter table public.wanted_scans enable row level security;
-- Only the server writes (rule 3). The owner may read and withdraw their own list.
revoke all on public.wanted_scans from anon, authenticated;
grant select, delete on public.wanted_scans to authenticated;
create policy "owner reads" on public.wanted_scans for select to authenticated using (user_id = (select auth.uid()));
create policy "owner withdraws" on public.wanted_scans for delete to authenticated using (user_id = (select auth.uid()));

-- The public board (rule 4). Counts cover only the first floor(total / 10) * 10 lists by save time, so one new
-- list changes nothing until nine more arrive, and an app shows only when 10 or more of those lists include it.
create function public.wanted_board() returns jsonb
language sql stable security definer set search_path = '' as $$
  with ordered as (
    select tokens, row_number() over (order by saved_at, user_id) as n, count(*) over () as total from public.wanted_scans
  ), released as (
    select tokens from ordered where n <= (total / 10) * 10
  )
  select jsonb_build_object(
    'macs', (select count(*) from released),
    'apps', coalesce((
      select jsonb_agg(jsonb_build_object('token', token, 'macs', macs) order by macs desc, token)
      from (select t as token, count(*) as macs from released, unnest(tokens) as t group by t having count(*) >= 10) as apps
    ), '[]'::jsonb)
  )
$$;

-- ---------- Bounty links: a claimed card linked by its builder to a Wanted card. A milestone, never money. ----------
create function private.claim_holder(p_slug text) returns uuid
language sql stable security definer set search_path = '' as $$
  select user_id from public.claims where slug = p_slug and removed_at is null
$$;
create function private.on_wanted_board(p_token text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from jsonb_array_elements(public.wanted_board() -> 'apps') as a where a ->> 'token' = p_token)
$$;
revoke all on function private.claim_holder(text), private.on_wanted_board(text) from public;
grant execute on function private.claim_holder(text), private.on_wanted_board(text) to authenticated;

create table public.bounty_links (
  slug text primary key references public.claims on delete cascade,
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  wanted_token text not null check (wanted_token ~ '^[a-z0-9][a-z0-9.-]{0,63}(@[a-z0-9.-]{1,32})?$'),
  linked_at timestamptz not null default now()
);

alter table public.bounty_links enable row level security;
-- The claimant links or unlinks. A link needs the card's live claim and a Wanted card on the board at that moment.
-- The OSI license lives in the card's evidence file, so lib/bounty.ts checks it every time the milestone is shown.
revoke all on public.bounty_links from anon, authenticated;
grant select, delete on public.bounty_links to authenticated;
grant insert (slug, wanted_token) on public.bounty_links to authenticated;
create policy "claimant reads" on public.bounty_links for select to authenticated using (user_id = (select auth.uid()));
create policy "claimant links" on public.bounty_links for insert to authenticated
  with check (user_id = (select auth.uid()) and private.claim_holder(slug) = (select auth.uid()) and private.on_wanted_board(wanted_token));
create policy "claimant unlinks" on public.bounty_links for delete to authenticated using (user_id = (select auth.uid()));

-- Every live link, with the claim's GitHub receipt. Never who holds it.
create function public.bounty_links()
returns table (slug text, wanted_token text, linked_at timestamptz, claim_source_url text, claim_checked_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select l.slug, l.wanted_token, l.linked_at, c.source_url, c.checked_at
  from public.bounty_links l join public.claims c on c.slug = l.slug and c.user_id = l.user_id and c.removed_at is null
  order by l.linked_at
$$;

-- ---------- Market value: a Stripe restricted key (AES-256-GCM, lib/crypto.ts) and the revenue read with it. ----------
-- One row per card, so deleting it removes the key and every number at once.
create table public.market_values (
  slug text primary key references public.claims on delete cascade,
  user_id uuid not null references auth.users on delete cascade,
  key_ciphertext text not null check (key_ciphertext ~ '^v1\.'),
  revenue jsonb not null, -- [{currency, gross, refunds, net, charges}], minor units, per currency, never converted
  period_start date not null,
  period_end date not null,
  read_at timestamptz not null,
  multiple numeric check (multiple > 0 and multiple <= 50), -- the builder's own stated assumption, or null
  shown boolean not null default false,
  created_at timestamptz not null default now(),
  check (period_end > period_start)
);

alter table public.market_values enable row level security;
-- No client ever reads the key: the column is not granted, so even the owner's select of it is refused.
-- Every write goes through the server, after it checks the claim.
revoke all on public.market_values from anon, authenticated;
grant select (slug, user_id, revenue, period_start, period_end, read_at, multiple, shown, created_at) on public.market_values to authenticated;
create policy "owner reads the numbers" on public.market_values for select to authenticated using (user_id = (select auth.uid()));

-- What a stranger may see: only when the builder chose to show it, on a card they still hold.
create function public.market_scenario(p_slug text)
returns table (revenue jsonb, period_start date, period_end date, read_at timestamptz, multiple numeric)
language sql stable security definer set search_path = '' as $$
  select m.revenue, m.period_start, m.period_end, m.read_at, m.multiple
  from public.market_values m join public.claims c on c.slug = m.slug and c.user_id = m.user_id and c.removed_at is null
  where m.slug = p_slug and m.shown
$$;

revoke truncate, references, trigger on public.wanted_scans, public.bounty_links, public.market_values from authenticated;
revoke all on function public.wanted_board(), public.bounty_links(), public.market_scenario(text) from public;
grant execute on function public.wanted_board(), public.bounty_links(), public.market_scenario(text) to anon, authenticated;
