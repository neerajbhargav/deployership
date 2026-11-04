import { test } from "node:test";
import assert from "node:assert/strict";
import { checkStripeKey, money, readRevenue, revenuePeriod, scenario } from "../lib/revenue.ts";

const KEY = "rk_live_51ExampleOnlyNotARealKey0000";
const NOW = new Date("2026-11-01T02:00:00Z");

test("only a live restricted key is accepted; a secret key, which can move money, is refused", () => {
  assert.equal(checkStripeKey(KEY).ok, true);
  assert.equal(checkStripeKey(` ${KEY}\n`).ok, true, "pasted with spaces");
  for (const bad of ["sk_live_51Abc0000000000000000", "rk_test_51Abc0000000000000000", "pk_live_51Abc0000000000000000", "rk_live_", "", "rk_live_abc def"])
    assert.equal(checkStripeKey(bad).ok, false, bad);
  assert.match((checkStripeKey("sk_live_51Abc0000000000000000") as { reason: string }).reason, /move money/);
});

test("the period is the 12 complete calendar months before this one, in UTC", () => {
  assert.deepEqual(revenuePeriod(NOW), { start: "2025-11-01", end: "2026-11-01" });
  assert.deepEqual(revenuePeriod(new Date("2026-03-31T23:59:59Z")), { start: "2025-03-01", end: "2026-03-01" });
});

// Stripe, faked: two pages of charges. Only GET, only the key the builder gave, only the period asked for.
function stripe(pages: Record<string, unknown>[][], seen: string[] = []) {
  return (async (input: string | URL | Request, init?: RequestInit) => {
    const u = new URL(String(input));
    seen.push(u.search);
    assert.equal(u.origin + u.pathname, "https://api.stripe.com/v1/charges");
    assert.equal(init?.method ?? "GET", "GET", "never a write");
    assert.equal(new Headers(init?.headers).get("authorization"), `Bearer ${KEY}`);
    assert.equal(u.searchParams.get("created[gte]"), String(Date.UTC(2025, 10, 1) / 1000));
    assert.equal(u.searchParams.get("created[lt]"), String(Date.UTC(2026, 10, 1) / 1000));
    const i = u.searchParams.get("starting_after") ? 1 : 0;
    return new Response(JSON.stringify({ object: "list", data: pages[i], has_more: i < pages.length - 1 }));
  }) as typeof fetch;
}

const charge = (id: string, amount: number, refunded: number, currency = "usd", status = "succeeded") => ({ id, object: "charge", amount, amount_refunded: refunded, currency, status, paid: status === "succeeded" });

test("revenue is gross succeeded charges minus refunds, per currency, never converted", async () => {
  const seen: string[] = [];
  const pages = [
    [charge("ch_1", 2900, 0), charge("ch_2", 2900, 2900), charge("ch_3", 4900, 0, "usd", "failed")],
    [charge("ch_4", 9900, 1000), charge("ch_5", 5000, 0, "eur"), { ...charge("ch_6", 7000, 0), captured: false }],
  ];
  const r = await readRevenue(KEY, NOW, stripe(pages, seen));
  assert.ok(r.ok);
  assert.deepEqual(r.revenue, [
    { currency: "eur", gross: 5000, refunds: 0, net: 5000, charges: 1 },
    { currency: "usd", gross: 15700, refunds: 3900, net: 11800, charges: 3 }, // 29 + 29 + 99 gross; 29 + 10 refunded; the failed $49 and the uncaptured $70 are out
  ]);
  assert.deepEqual({ start: r.period_start, end: r.period_end }, { start: "2025-11-01", end: "2026-11-01" });
  assert.equal(seen.length, 2);
  assert.match(seen[1], /starting_after=ch_3/);
});

test("Stripe's refusals become plain reasons, and nothing is stored from a partial read", async () => {
  const answer = (status: number) => (async () => new Response(JSON.stringify({ error: { message: "x" } }), { status })) as unknown as typeof fetch;
  assert.match((await readRevenue(KEY, NOW, answer(401)) as { reason: string }).reason, /didn't accept/);
  assert.match((await readRevenue(KEY, NOW, answer(403)) as { reason: string }).reason, /Read on Charges/);
  assert.equal((await readRevenue(KEY, NOW, answer(500))).ok, false);
  const down = (async () => {
    throw new Error("offline");
  }) as unknown as typeof fetch;
  assert.equal((await readRevenue(KEY, NOW, down)).ok, false);
  const endless = (async () => new Response(JSON.stringify({ data: [charge(`ch_${Math.random()}`, 100, 0)], has_more: true }))) as unknown as typeof fetch;
  assert.match((await readRevenue(KEY, NOW, endless, 3) as { reason: string }).reason, /stopped/);
});

test("money is printed in the currency's own units; the scenario is revenue × the builder's multiple, per currency", () => {
  assert.equal(money(11800, "usd"), "$118");
  assert.equal(money(11850, "usd"), "$118.50");
  assert.equal(money(5000, "eur"), "€50");
  assert.equal(money(120000, "jpy"), "¥120,000", "zero-decimal currencies have no cents");
  const rev = [{ currency: "usd", gross: 15700, refunds: 3900, net: 11800, charges: 3 }];
  assert.deepEqual(scenario(rev, 2.5), [{ currency: "usd", net: "$118", value: "$295" }]);
  assert.deepEqual(scenario(rev, null), [], "no multiple, no scenario");
});
