import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import type { CaskIndex } from "../lib/match.ts";
import type { Prices } from "../lib/mac.ts";
import { checkContribution, paidTokens, wantedCard, wantedCards, wantedPrices } from "../lib/wanted.ts";

const index = JSON.parse(readFileSync(new URL("../data/cask-index.json", import.meta.url), "utf8")) as CaskIndex;
const prices = JSON.parse(readFileSync(new URL("../data/prices.json", import.meta.url), "utf8")) as Prices;
const wp = wantedPrices(prices);

test("a scan sends only its paid apps with a price on file, each once", () => {
  assert.deepEqual(paidTokens(["maccy", "1password", "slack", "sketch", "1password", "__proto__"], wp), ["1password", "sketch"]);
  assert.deepEqual(paidTokens(["maccy", "stats"], wp), []);
});

test("every Wanted price is a cask a scan can match, with a receipt, and never reaches the Your Mac replacement line", () => {
  assert.ok(wp.size >= 5);
  const tokens = new Set(index.casks.map((c) => c.token));
  for (const [t, p] of wp) {
    assert.ok(tokens.has(t), `${t} is in the cask index`);
    assert.match(p.price_url, /^https:\/\//);
    assert.ok(!Number.isNaN(Date.parse(p.fetched_at)) && p.basis.length > 10, `${t} names its plan and period`);
  }
  // The Mac card looks prices up by cask token; a token never has a colon, so a "wanted:" key is invisible to it.
  for (const k of Object.keys(prices)) if (k.includes(":")) assert.ok(k.startsWith("wanted:"));
  assert.equal([...tokens].some((t) => t.includes(":")), false);
});

test("the server accepts a scan's paid-app list and refuses anything else", () => {
  assert.deepEqual(checkContribution({ source: "scan", tokens: ["sketch", "1password"] }, wp), { ok: true, tokens: ["1password", "sketch"] });
  const refused = [
    { source: "pick", tokens: ["sketch"] }, // hand-picked apps never count
    { tokens: ["sketch"] },
    { source: "scan", tokens: [] },
    { source: "scan", tokens: ["sketch", "sketch"] },
    { source: "scan", tokens: ["maccy"] }, // no Wanted price
    { source: "scan", tokens: ["sketch", "My Secret App"] },
    { source: "scan", tokens: "sketch" },
    { source: "scan", tokens: [1] },
    null,
  ];
  for (const body of refused) assert.equal(checkContribution(body, wp).ok, false, JSON.stringify(body));
});

test("a Wanted card needs a price and 10 Macs; spend is Macs × the year-one price, largest first", () => {
  const board = { macs: 40, apps: [{ token: "1password", macs: 14 }, { token: "sketch", macs: 12 }, { token: "maccy", macs: 30 }, { token: "setapp", macs: 9 }] };
  const cards = wantedCards(board, wp, index);
  assert.deepEqual(
    cards.map((c) => [c.token, c.name, c.macs, c.of, c.spendCents]),
    [
      ["sketch", "Sketch", 12, 40, 144_000],
      ["1password", "1Password", 14, 40, 67_032], // 14 × $47.88 = $670.32, in cents so it never drifts
    ],
  );
  assert.deepEqual(wantedCards({ macs: 0, apps: [] }, wp, index), []);
});

test("the Wanted card states its count with the denominator, its price with the receipt, and never says build", () => {
  const [c] = wantedCards({ macs: 40, apps: [{ token: "1password", macs: 14 }] }, wp, index);
  const card = wantedCard(c, "2026-11-01");
  assert.equal(card.figure.amount, "$670");
  assert.equal(card.figure.label, "Estimated spend, year one");
  assert.deepEqual(card.stats.map((s) => [s.label, s.value]), [["Macs", "14"], ["Opted-in Macs", "40"], ["Price, year one", "$47.88"]]);
  assert.equal(card.provenance, "Observed in scans");
  const price = card.receipts.find((r) => r.url === "https://1password.com/pricing/personal");
  assert.equal(price?.fetched, "2026-11-01");
  assert.match(card.receipts[0].value, /14 of 40/);
  assert.match(card.method!, /14 × \$47\.88 = \$670\.32/);
  const words = JSON.stringify(card);
  assert.doesNotMatch(words, /should build|build this|demand|alternative to|—/i);
});
