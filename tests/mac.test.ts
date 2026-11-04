import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { matchApps, parseScan, type CaskIndex } from "../lib/match.ts";
import { decodeMacShare, encodeMacShare, macCard, summarizeMac, thankList, type Prices } from "../lib/mac.ts";

const index = JSON.parse(readFileSync(new URL("../data/cask-index.json", import.meta.url), "utf8")) as CaskIndex;
const scan = parseScan(readFileSync(new URL("./fixtures/system-profiler.json", import.meta.url), "utf8"));
if (!scan.ok) throw new Error(scan.error);
const matched = matchApps(scan.apps, index);

test("the fixture Mac counts 12 apps, 10 in Homebrew, 7 checked on GitHub, 7 open source, 6 indie builders", () => {
  const s = summarizeMac(matched, "scan", []);
  // Checked and open source: Thorium, Maccy, Stats, Handy, LuLu, KnockKnock, Hidden Bar. LuLu and KnockKnock share one builder.
  // Firefox, Telegram and CleanShot X are in Homebrew, but their casks link no GitHub repo, so they can't be checked.
  assert.deepEqual(s, { mode: "scan", apps: 12, homebrew: 10, checked: 7, openSource: 7, indie: 6, shown: [] });
});

test("the card says how many apps could be checked for open source", () => {
  const card = macCard(summarizeMac(matched, "scan", []), index, {}, "2026-10-31");
  assert.deepEqual(card.stats.find((x) => x.label.startsWith("Open source")), { value: "7", label: "Open source of 7 checked" });
  assert.equal(card.receipts.find((r) => r.what === "Open source")?.value, "7 of 7 checked");
});

test("the thank-them list groups apps by builder and links straight to their own sponsor pages", () => {
  const list = thankList(["lulu", "knockknock", "maccy", "firefox"], index);
  assert.deepEqual(list.map((b) => [b.login, b.apps.map((a) => a.token)]), [
    ["p0deje", ["maccy"]],
    ["objective-see", ["lulu", "knockknock"]],
  ]);
  for (const b of list) for (const s of b.sponsors) assert.match(s.url, /^https:\/\/(?!([a-z]+\.)?deployership\.)/);
});

test("a share link carries only the counts and the apps chosen, and reads back the same", () => {
  const s = summarizeMac(matched, "scan", ["maccy", "lulu"]);
  const q = encodeMacShare(s, "2026-10-31");
  assert.equal(q, "m=scan&n=12&h=10&c=7&o=7&b=6&t=maccy%2Clulu&d=2026-10-31");
  assert.deepEqual(decodeMacShare(new URLSearchParams(q), index), { summary: s, date: "2026-10-31" });
});

test("crafted or broken links are refused, never a crash", () => {
  const good = "m=scan&n=12&h=10&c=7&o=7&b=6";
  for (const q of [
    "",
    "m=scan&n=12&h=10&o=7&b=6", // no checked count
    "m=scan&n=12&h=10&c=11&o=0&b=0", // more apps checked than in Homebrew
    "m=scan&n=12&h=10&c=3&o=4&b=0", // more open source than checked
    "m=scan&n=12&h=10&c=3&o=0&b=4", // more indie builders than apps checked
    "m=scan&n=12&h=10&c=1&o=1&b=1&t=maccy,lulu", // shows two checked apps but claims one
    "m=pick&n=3&h=2&c=0&o=0&b=0", // a hand-picked list is all Homebrew apps
    "m=__proto__&n=1&h=1&c=0&o=0&b=0",
    "m=constructor&n=1&h=1&c=0&o=0&b=0",
    "m=toString&n=1&h=1&c=0&o=0&b=0",
    `${good}&t=__proto__`,
    `${good}&t=constructor`,
    `${good}&t=toString`,
    `${good}&t=hasOwnProperty`,
    `${good}&t=maccy,maccy`, // the same app twice
    `${good}&t=not-a-cask`,
    "m=scan&n=12&h=13&c=0&o=0&b=0", // more Homebrew apps than apps
    "m=scan&n=12&h=10&c=10&o=11&b=0",
    "m=scan&n=-1&h=0&c=0&o=0&b=0",
    "m=scan&n=1e3&h=0&c=0&o=0&b=0",
    "m=scan&n=12&h=10&c=7&o=0&b=5&t=maccy", // shows an open-source app but claims none
    "m=scan&n=12&h=10&c=7&o=2&b=0&t=maccy,lulu", // shows two indie builders but claims none
    "__proto__=1&constructor=1",
  ]) {
    assert.equal(decodeMacShare(new URLSearchParams(q), index), null, q);
  }
  for (const d of ["2026-02-31", "2026-13-01", "soon"]) assert.equal(decodeMacShare(new URLSearchParams(`${good}&d=${d}`), index)?.date, "", d); // not a real day: no date shown
});

test("no prices on file means no dollar line; each price carries its receipt", () => {
  const s = summarizeMac(matched, "scan", ["maccy", "stats"]);
  const plain = macCard(s, index, {}, "2026-10-31");
  assert.equal(plain.figure.currency, false);
  assert.equal(plain.figure.amount, "12");
  assert.doesNotMatch(JSON.stringify(plain), /\$/);

  // A made-up price, only to exercise the line. Real ones come from the AlternativeTo lookups.
  const prices: Prices = {
    maccy: { year_one_usd: 30, alternative: "Example Paste", alternative_url: "https://alternativeto.net/software/maccy/", price_url: "https://example.com/pricing", basis: "annual plan", fetched_at: "2026-11-01T15:00:00Z" },
  };
  const priced = macCard(s, index, prices, "2026-10-31");
  assert.equal(priced.figure.currency, true);
  assert.equal(priced.figure.amount, "$30");
  const receipt = priced.receipts.find((r) => r.url === "https://example.com/pricing");
  assert.equal(receipt?.value, "$30");
  assert.equal(receipt?.fetched, "2026-11-01");
});

// Against a running server: BASE_URL=http://localhost:3111 npm test
const BASE = process.env.BASE_URL;
test("crafted /mac links get a controlled answer from the page and the image, never a 500", { skip: !BASE }, async () => {
  const get = (path: string) => fetch(`${BASE}${path}`, { signal: AbortSignal.timeout(10000) });
  for (const t of ["__proto__", "constructor", "toString", "hasOwnProperty"]) {
    for (const q of [`m=scan&n=3&h=2&c=0&o=0&b=0&t=${t}`, `m=${t}&n=3&h=2&c=0&o=0&b=0`]) {
      assert.equal((await get(`/mac/og?${q}`)).status, 400, `og ${q}`);
      const page = await get(`/mac/card?${q}`);
      assert.equal(page.status, 200, `page ${q}`);
      assert.match(await page.text(), /This card link doesn/);
    }
  }
  const good = "m=scan&n=12&h=10&c=7&o=7&b=6&t=maccy%2Clulu&d=2026-10-31";
  const og = await get(`/mac/og?${good}`);
  assert.equal(og.status, 200);
  assert.equal(og.headers.get("content-type"), "image/png");
  const page = await (await get(`/mac/card?${good}`)).text();
  assert.match(page, /Built by indie builders/);
  assert.match(page, /buymeacoffee\.com\/p0deje/);
});
