// The collection (PRODUCT.md piece 9): shelves, search, builder cards, Series drops and plain-English app pages.
// Pure: every page and the tests share it. Every number comes from a card's own facts.
import { TIER_NAME, type EarnedTier } from "./evidence.ts"; // relative, so node --test can load it
import { claimUrl, proofCard, type CardEvidence, type Fact } from "./proof.ts";
import type { CardData, Receipt } from "@/components/Card";

const n = (x: number) => x.toLocaleString("en-US");
const day = (iso: string) => iso.slice(0, 10);
const days = (from: string, to: string) => Math.round((Date.parse(to) - Date.parse(from)) / 86_400_000);
const RANK: (EarnedTier | null)[] = ["secret", "gold", "holo", "foil", "common", null];

/** What a thumbnail, a shelf and the search need from a card. */
export type Item = {
  slug: string;
  name: string;
  maker: string;
  login: string;
  desc: string;
  tier: EarnedTier | null;
  figure: { amount: string; label: string };
  installs: number | null;
  latest: string | null; // newest stable release on GitHub, the Mac App Store or a Sparkle feed
  first: string | null; // first release, only when every release was read
};

export function itemOf(e: CardEvidence, today: string): Item {
  const { data, tier } = proofCard(e, today);
  const f = e.facts;
  return {
    slug: e.slug,
    name: e.name,
    maker: data.maker ?? e.maker.login,
    login: e.maker.login,
    desc: e.desc ?? "",
    tier,
    figure: { amount: data.figure.amount, label: data.figure.label },
    installs: f.installs_365d.value,
    latest: [f.latest_release.value, f.app_store?.value.date, f.sparkle?.value.date].filter((d): d is string => !!d).sort().at(-1) ?? null,
    first: f.first_release.value,
  };
}

const fold = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
/** Every word of the query appears in the name, maker, GitHub login, slug or description. */
export function matches(item: Item, q: string): boolean {
  const hay = fold(`${item.name} ${item.maker} ${item.login} ${item.slug} ${item.desc}`);
  return fold(q).split(/\s+/).filter(Boolean).every((w) => hay.includes(w));
}

export type Shelf = { id: string; title: string; caption: string; items: Item[] };

/** Only shelves the evidence supports. Empty shelves are left out. */
export function shelves(items: Item[], today: string, series: Item[] = []): Shelf[] {
  const byInstalls = (a: Item, b: Item) => (b.installs ?? -1) - (a.installs ?? -1);
  return [
    { id: "series-1", title: "Series 1", caption: "Revealed so far, in serial order.", items: series },
    {
      id: "top",
      title: "Secret rare and Gold",
      caption: "Releases in 10 of the last 12 months. Secret rare also needs public code and 50,000 installs in a year.",
      items: items.filter((i) => i.tier === "secret" || i.tier === "gold").sort((a, b) => RANK.indexOf(a.tier) - RANK.indexOf(b.tier) || byInstalls(a, b)),
    },
    { id: "installed", title: "Most installed", caption: "The top 24 by Homebrew installs in the last 12 months. Install events, not people.", items: items.filter((i) => i.installs !== null).sort(byInstalls).slice(0, 24) },
    {
      id: "recent",
      title: "Released in the last 30 days",
      caption: "Newest release first, from GitHub, the Mac App Store or the app's update feed.",
      items: items.filter((i) => i.latest && days(i.latest, today) <= 30).sort((a, b) => (a.latest! < b.latest! ? 1 : a.latest! > b.latest! ? -1 : 0)),
    },
    {
      id: "longest",
      title: "Longest running",
      caption: "The 24 with the earliest first release on GitHub.",
      items: items.filter((i) => i.first).sort((a, b) => (a.first! < b.first! ? -1 : a.first! > b.first! ? 1 : 0)).slice(0, 24),
    },
  ].filter((s) => s.items.length);
}

/** The line under a thumbnail on a shelf: the fact the shelf sorts by, else what the app does. */
export const shelfNote = (shelf: string, i: Item) =>
  shelf === "recent" && i.latest ? `Released ${i.latest}` : shelf === "longest" && i.first ? `First release ${i.first}` : i.desc || i.name;

export type Builder = {
  login: string;
  name: string;
  x: string | null;
  type: string | null;
  cards: { e: CardEvidence; tier: EarnedTier | null }[];
  live: number;
  best: EarnedTier | null;
  installs: number | null; // Homebrew installs, 12 months, summed; null when any card has none
  since: { year: string; exact: boolean; fact: Fact<string | null> };
  line: string; // "4 live · 2 Holo · deploying since 2024"
};

/** One maker's cards, summed and counted. `cards` share one GitHub owner. */
export function builderOf(cards: CardEvidence[], today: string): Builder {
  const rows = cards.map((e) => ({ e, tier: proofCard(e, today).tier })).sort((a, b) => RANK.indexOf(a.tier) - RANK.indexOf(b.tier));
  const live = rows.filter((r) => r.tier).length;
  const shiny = (["secret", "gold", "holo"] as const).map((t) => [t, rows.filter((r) => r.tier === t).length] as const).filter(([, c]) => c);
  // The first release is exact only when every release of every card was read; otherwise the year is a bound.
  const firsts = rows.map(({ e }) => (e.facts.first_release.value ? e.facts.first_release : e.facts.oldest_release_seen)).filter((x) => x.value);
  const earliest = firsts.sort((a, b) => (a.value! < b.value! ? -1 : 1))[0] ?? rows[0].e.facts.created_at;
  const exact = rows.every(({ e }) => e.facts.first_release.value);
  const year = earliest.value!.slice(0, 4);
  const installs = rows.every(({ e }) => e.facts.installs_365d.value !== null) ? rows.reduce((s, { e }) => s + e.facts.installs_365d.value!, 0) : null;
  const m = cards[0].maker;
  return {
    login: m.login,
    name: m.name ?? m.login,
    x: m.x,
    type: m.type,
    cards: rows,
    live,
    best: rows[0].tier,
    installs,
    since: { year, exact, fact: earliest },
    line: [`${live} live`, ...shiny.map(([t, c]) => `${c} ${TIER_NAME[t]}`), `deploying since ${year}${exact ? "" : " or earlier"}`].join(" · "),
  };
}

export const receipt = (what: string, value: string, fact: Fact<unknown>): Receipt => ({
  what,
  value,
  source: fact.source_url.replace(/^https?:\/\//, ""),
  url: fact.source_url,
  field: fact.note ? `${fact.field}; ${fact.note}` : fact.field,
  fetched: day(fact.fetched_at),
});

/** The builder card: their apps summed and counted, with each app's installs as a receipt. */
export function builderCard(b: Builder): CardData {
  const apps = b.cards.length;
  const plural = (k: number, one: string, many: string) => `${k} ${k === 1 ? one : many}`;
  const shiny = (["secret", "gold", "holo"] as const).map((t) => ({ value: String(b.cards.filter((c) => c.tier === t).length), label: TIER_NAME[t] })).filter((s) => s.value !== "0");
  const label = (e: CardEvidence) => (b.cards.some((c) => c.e !== e && c.e.name === e.name) ? `${e.name} (${e.slug})` : e.name);
  const since = `Deploying since ${b.since.year}${b.since.exact ? "" : " or earlier"}`;
  return {
    slug: `@${b.login}`,
    name: b.name,
    line: `github.com/${b.login}`,
    figure:
      b.installs !== null
        ? { amount: n(b.installs), currency: false, label: "Homebrew installs, 12 months", note: `${plural(apps, "app", "apps")}, summed` }
        : { amount: String(b.live), currency: false, label: "Apps verified live" },
    stats: [{ value: String(apps), label: apps === 1 ? "App" : "Apps" }, { value: String(b.live), label: "Live" }, ...shiny].slice(0, 4),
    stamp: since,
    seal: `Builder · ${plural(apps, "app", "apps")}`,
    fetched: b.cards.map(({ e }) => day(e.fetched_at)).sort().at(-1)!,
    method: "Installs are summed across this builder's cards. Each card earns its own tier on its proof page.",
    receipts: [
      ...b.cards.flatMap(({ e }) => (e.facts.installs_365d.value === null ? [] : [receipt(`${label(e)}, installs`, n(e.facts.installs_365d.value), e.facts.installs_365d)])),
      receipt(since, b.since.fact.value ?? "", b.since.fact),
    ],
    claimUrl: claimUrl(`builder ${b.login}`),
  };
}

export type SeriesFile = { series: number; picks: { reveal: string; slug: string | null }[] };
export type Slot = { serial: string; reveal: string; slug: string | null };

/** Serials come from the picks order. A slug leaves this function only after its reveal time. */
export function seriesSlots(file: SeriesFile, now: number): Slot[] {
  return file.picks.map((p, i) => ({
    serial: `#${String(i + 1).padStart(3, "0")} · Series ${file.series}`,
    reveal: p.reveal,
    slug: p.slug && Date.parse(p.reveal) <= now ? p.slug : null,
  }));
}

export type Row = { label: string; value: string; note?: string; href?: string; code?: boolean; source: { url: string; read: string } };

function ago(date: string, read: string) {
  const d = days(date, read);
  if (d < 60) return `${d} ${d === 1 ? "day" : "days"} before this read`;
  const [y1, m1, d1] = date.split("-").map(Number);
  const [y2, m2, d2] = read.split("-").map(Number);
  const months = (y2 - y1) * 12 + (m2 - m1) - (d2 < d1 ? 1 : 0);
  return `${months} months before this read`;
}

/** The plain-English app page: is it maintained, who makes it and where its code lives, how to install it. Facts only. */
export function appFacts(e: CardEvidence) {
  const f = e.facts;
  const src = (fact: Fact<unknown>) => ({ url: fact.source_url, read: day(fact.fetched_at) });
  const read = day(f.latest_release.fetched_at);
  const status = f.homepage_status.value;
  const bot = status === 401 || status === 403 || status === 429;
  const store = f.app_store?.value;

  const maintained: Row[] = [
    f.latest_release.value
      ? { label: "Latest release", value: f.latest_release.value, note: ago(f.latest_release.value, read), source: src(f.latest_release) }
      : { label: "Latest release", value: "No stable release on GitHub", source: src(f.latest_release) },
    ...(store?.version ? [{ label: "Mac App Store version", value: [store.version, store.date].filter(Boolean).join(", "), source: src(f.app_store!) }] : []),
    ...(f.sparkle ? [{ label: "Update feed version", value: [f.sparkle.value.version, f.sparkle.value.date].filter(Boolean).join(", "), source: src(f.sparkle) }] : []),
    f.first_release.value
      ? { label: "Releases", value: n(f.releases.value), source: src(f.releases) }
      : { label: "Releases", value: `${n(f.releases.value)}+`, note: `the latest ${n(f.releases.value)} were read`, source: src(f.releases) },
    { label: "Months with a release", value: `${f.release_months_12.value} of the last 12`, source: src(f.release_months_12) },
    { label: "Last push to the code", value: f.pushed_at.value, note: ago(f.pushed_at.value, read), source: src(f.pushed_at) },
    { label: "Repository", value: f.archived.value ? "Archived by its owner" : "Not archived", source: src(f.archived) },
    { label: "Homebrew cask", value: f.cask_deprecated.value ? "Deprecated or disabled by Homebrew" : "Not deprecated", source: src(f.cask_deprecated) },
    {
      label: "Homepage",
      value: status === null ? "No answer" : `HTTP ${status}`,
      ...(bot ? { note: "bot protection answered, so the site is up" } : {}),
      href: e.homepage,
      source: src(f.homepage_status),
    },
  ];

  const who: Row[] = [
    {
      label: "Maker",
      value: e.maker.name ? `${e.maker.name} (${e.maker.login})` : e.maker.login,
      note: e.maker.type === "Organization" ? "an organization on GitHub" : e.maker.type === "User" ? "a person on GitHub" : undefined,
      href: `https://github.com/${e.maker.login}`,
      source: { url: `https://api.github.com/users/${e.maker.login}`, read: day(e.fetched_at) },
    },
    { label: "Code", value: `github.com/${e.repo}`, href: `https://github.com/${e.repo}`, source: src(f.stars) },
    { label: "License", value: f.license.value ?? "No license found", source: src(f.license) },
    ...(f.stars.value !== null ? [{ label: "GitHub stars", value: n(f.stars.value), source: src(f.stars) }] : []),
    { label: "On GitHub since", value: f.created_at.value, source: src(f.created_at) },
  ];

  // Cask tokens are the card slugs (scripts/refresh.py), channel and all: `thaw@beta`.
  const brew = `brew install --cask ${e.slug}`;
  const install: Row[] = [
    {
      label: "Homebrew",
      value: brew,
      code: true,
      ...(f.installs_365d.value !== null ? { note: `${n(f.installs_365d.value)} installs this way in the last 12 months; install events, not people` } : {}),
      source: src(f.installs_365d),
    },
    ...(store?.store_url
      ? [{ label: "Mac App Store", value: [store.version && `Version ${store.version}`, store.price === 0 ? "free" : store.price ? `$${store.price}` : null].filter(Boolean).join(", "), href: store.store_url, source: src(f.app_store!) }]
      : []),
    { label: "Homepage", value: e.homepage.replace(/^https?:\/\//, "").replace(/\/$/, ""), href: e.homepage, source: src(f.homepage_status) },
  ];

  return {
    install: { brew, appStore: store?.store_url ?? null },
    sections: [
      { title: "Is it maintained?", rows: maintained },
      { title: "Who makes it, and where its code lives", rows: who },
      { title: "How to install it", rows: install },
    ],
  };
}
