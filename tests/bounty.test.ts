import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import type { CaskIndex } from "../lib/match.ts";
import type { Prices } from "../lib/mac.ts";
import type { CardEvidence } from "../lib/proof.ts";
import { bountyMilestones } from "../lib/bounty.ts";
import { wantedPrices } from "../lib/wanted.ts";

const read = (p: string) => JSON.parse(readFileSync(new URL(p, import.meta.url), "utf8"));
const index = read("../data/cask-index.json") as CaskIndex;
const wp = wantedPrices(read("../data/prices.json") as Prices);
const handy = read("../data/cards/handy.json") as CardEvidence;
const closed: CardEvidence = { ...handy, slug: "closed", facts: { ...handy.facts, license: { ...handy.facts.license, value: "Vim" } } };
const cards = new Map([handy, closed].map((c) => [c.slug, c]));

const link = (slug: string, wanted_token: string) => ({
  slug,
  wanted_token,
  linked_at: "2026-11-01T03:00:00Z",
  claim_source_url: `https://api.github.com/repos/${cards.get(slug)?.repo ?? "x/y"}`,
  claim_checked_at: "2026-10-31T22:00:00Z",
});

test("a claimed card linked to a Wanted card, with an OSI license, gets Bounty claimed with three receipts", () => {
  const out = bountyMilestones([link("handy", "superhuman")], (s) => cards.get(s) ?? null, wp, index);
  assert.equal(out.length, 1);
  const m = out[0];
  assert.deepEqual([m.slug, m.id, m.reached.first_seen, m.reached.after], ["handy", "bounty-claimed", "2026-11-01", null]);
  assert.deepEqual(
    m.reached.receipts.map((r) => [r.what, r.value, r.source_url, r.fetched_at]),
    [
      ["Claimed by its builder", "cjpais/Handy", "https://api.github.com/repos/cjpais/Handy", "2026-10-31T22:00:00Z"],
      // The license receipt carries the card's own fetch time, which the daily refresh moves forward.
      ["License", "MIT", "https://api.github.com/repos/cjpais/Handy", handy.facts.license.fetched_at],
      ["Linked to a Wanted card", "Superhuman", "/wanted/superhuman", "2026-11-01T03:00:00Z"],
    ],
  );
  assert.match(m.reached.receipts[2].note!, /no money/i);
});

test("no OSI license, no card, or no Wanted price: no milestone", () => {
  const load = (s: string) => cards.get(s) ?? null;
  assert.deepEqual(bountyMilestones([link("closed", "sketch"), link("gone", "sketch"), link("handy", "maccy")], load, wp, index), []);
});
