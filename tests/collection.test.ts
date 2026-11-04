import { test } from "node:test";
import assert from "node:assert/strict";
import { appFacts, builderCard, builderOf, itemOf, matches, seriesSlots, shelves, type Item } from "../lib/collection.ts";
import { cardSlugs, loadCard } from "../lib/cards.server.ts";
import type { CardEvidence } from "../lib/proof.ts";

const at = "2026-11-01T01:19:02Z";
const f = <T,>(value: T) => ({ value, source_url: "https://api.github.com/repos/p0deje/Maccy", field: "x", fetched_at: at });
// Shape of data/cards/maccy.json, values from the 2026-11-01 fetch.
const maccy: CardEvidence = {
  slug: "maccy",
  name: "Maccy",
  desc: "Clipboard manager",
  homepage: "https://maccy.app/",
  repo: "p0deje/Maccy",
  maker: { login: "p0deje", name: "Alex Rodionov", x: "p0deje", type: "User" },
  fetched_at: at,
  facts: {
    installs_365d: f(111017),
    installs_90d: f(24517),
    installs_30d: f(8404),
    cask_deprecated: f(false),
    stars: f(22159),
    license: f("MIT"),
    created_at: f("2018-01-31"),
    pushed_at: f("2026-10-26"),
    archived: f(false),
    releases: f(92),
    release_downloads: f(2861809),
    latest_release: f("2026-10-26"),
    oldest_release_seen: f("2018-01-31"),
    first_release: f("2018-01-31"),
    release_months_12: f(4),
    homepage_status: f(200),
  },
};
const card = (slug: string, facts: Partial<CardEvidence["facts"]>, rest: Partial<CardEvidence> = {}): CardEvidence => ({
  ...maccy,
  slug,
  name: slug,
  ...rest,
  facts: { ...maccy.facts, ...facts },
});
const today = "2026-11-01";
const all = cardSlugs().map((s) => loadCard(s)!);

test("search finds a card by name, maker or what it does, ignoring case and accents", () => {
  const item = itemOf(card("maccy", {}, { name: "Maccy", maker: { login: "p0deje", name: "Aléx Rodionov", x: null, type: "User" } }), today);
  for (const q of ["macc", "CLIPBOARD", "alex", "p0deje", "rodionov clipboard", "  "]) assert.ok(matches(item, q), q);
  for (const q of ["handy", "clipboard handy"]) assert.ok(!matches(item, q), q);
});

test("shelves hold only cards that meet their rule, in their order, and empty shelves are left out", () => {
  const items = [
    card("gold", { installs_365d: f(50_000), latest_release: f("2026-10-29"), release_months_12: f(11) }),
    card("secret", { installs_365d: f(60_000), latest_release: f("2026-10-20"), release_months_12: f(12) }),
    card("old-foil", { installs_365d: f(5_000), latest_release: f("2026-09-20"), first_release: f("2012-04-01") }),
    card("paged", { installs_365d: f(2_000), latest_release: f("2026-08-01"), first_release: f(null) }),
  ].map((e) => itemOf(e, today));
  const s = Object.fromEntries(shelves(items, today).map((x) => [x.id, x.items.map((i: Item) => i.slug)]));
  assert.deepEqual(s.top, ["secret", "gold"]);
  assert.deepEqual(s.installed, ["secret", "gold", "old-foil", "paged"]);
  assert.deepEqual(s.recent, ["gold", "secret"]); // newest first; old-foil and paged released over 30 days ago
  assert.deepEqual(s.longest, ["old-foil", "gold", "secret"]); // paged: its first release is unknown
  assert.equal(s["series-1"], undefined);
});

test("a builder card counts live cards, shiny tiers and the first year, all from the cards", () => {
  const b = builderOf([
    card("a", { installs_365d: f(60_000), release_months_12: f(11) }), // Secret rare
    card("b", { installs_365d: f(12_000), release_months_12: f(2), first_release: f("2016-05-01") }), // Holo
    card("c", { installs_365d: f(400), release_downloads: f(10), homepage_status: f(404) }), // not verified
  ], today);
  assert.equal(b.line, "2 live · 1 Secret rare · 1 Holo · deploying since 2016");
  assert.equal(b.installs, 72_400);
  assert.equal(b.best, "secret");
  const face = builderCard(b);
  assert.equal(face.figure.amount, "72,400");
  assert.deepEqual(face.receipts.map((r) => r.value), ["60,000", "12,000", "400", "2016-05-01"]); // every addend, then the year
  // A card with 100+ releases has an unknown first release, so the year is a bound.
  assert.match(builderOf([card("d", { first_release: f(null), oldest_release_seen: f("2019-02-02") })], today).line, /deploying since 2019 or earlier$/);
});

test("a series card's slug and front stay out of the slot until its reveal time", () => {
  const picks = [
    { reveal: "2026-12-02T14:00:00Z", slug: "maccy" },
    { reveal: "2026-12-02T14:00:00Z", slug: "handy" },
    { reveal: "2026-12-03T14:00:00Z", slug: null },
  ];
  const before = seriesSlots({ series: 1, picks }, Date.parse("2026-12-02T13:59:59Z"));
  assert.deepEqual(before.map((s) => s.slug), [null, null, null]);
  assert.ok(!JSON.stringify(before).includes("maccy") && !JSON.stringify(before).includes("handy"));
  const after = seriesSlots({ series: 1, picks }, Date.parse("2026-12-02T14:00:00Z"));
  assert.deepEqual(after.map((s) => [s.serial, s.slug]), [["#001 · Series 1", "maccy"], ["#002 · Series 1", "handy"], ["#003 · Series 1", null]]);
});

test("app pages state facts with a source on every line, and never a verdict", () => {
  const verdict = /\b(safe|dead|abandoned|unmaintained|trustworthy|healthy|risky)\b/i;
  for (const e of all) {
    const a = appFacts(e);
    assert.equal(a.install.brew, `brew install --cask ${e.slug}`);
    for (const row of a.sections.flatMap((s) => s.rows)) {
      assert.match(row.source.url, /^https:\/\//, `${e.slug} ${row.label}`);
      assert.ok(!verdict.test(`${row.label} ${row.value} ${row.note ?? ""}`), `${e.slug}: ${row.label} ${row.value}`);
    }
  }
  const archived = appFacts(card("x", { archived: f(true), latest_release: f("2025-04-20") }));
  const rows = archived.sections.flatMap((s) => s.rows);
  assert.equal(rows.find((r) => r.label === "Repository")?.value, "Archived by its owner");
  assert.equal(rows.find((r) => r.label === "Latest release")?.note, "18 months before this read");
});

// Against a running server: BASE_URL=http://localhost:3114 npm test
const BASE = process.env.BASE_URL;
test("collection routes answer, and unknown or hostile names get a 404, never a 500", { skip: !BASE }, async () => {
  const get = (p: string) => fetch(`${BASE}${p}`, { signal: AbortSignal.timeout(10_000) });
  for (const p of ["/collection", "/series/1", "/b/p0deje", "/b/P0DEJE", "/app/maccy", "/app/thaw%40beta", "/m/maccy/10k-installs"]) assert.equal((await get(p)).status, 200, p);
  const md = await get("/app/maccy/md");
  assert.match(md.headers.get("content-type") ?? "", /text\/markdown/);
  assert.match(await md.text(), /brew install --cask maccy/);
  assert.equal((await get("/b/p0deje/opengraph-image")).headers.get("content-type"), "image/png");
  for (const p of ["/app/nope", "/app/nope/md", "/b/nope", "/m/maccy/bounty-claimed", "/m/maccy/__proto__", "/m/maccy/constructor", "/m/nope/v1"]) assert.equal((await get(p)).status, 404, p);
});
