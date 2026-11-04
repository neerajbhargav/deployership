// Market value against the local stack, with Stripe faked (no Stripe account exists; nothing calls Stripe for real).
// The key is stored sealed, opens only on the server, and one delete removes it with every number.
import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { createClient } from "@supabase/supabase-js";

process.env.REVENUE_KEY_SECRET ??= randomBytes(32).toString("base64");
const { deleteMarketValue, rereadRevenue, saveKey, setScenario } = await import("../../lib/revenue.server.ts");

const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const opts = { auth: { persistSession: false, autoRefreshToken: false } };
const admin = createClient(url, process.env.SUPABASE_SERVICE_ROLE_KEY!, opts);
const run = Date.now();
const slug = `revenue-${run}`;
const KEY = "rk_live_51ExampleOnlyNotARealKey0000";
let owner = "";
let other = "";

const stripe = (amount: number) =>
  (async (input: string | URL | Request, init?: RequestInit) => {
    assert.equal(init?.method, "GET");
    assert.equal(new Headers(init?.headers).get("authorization"), `Bearer ${KEY}`, "the stored key, opened on the server");
    assert.match(String(input), /^https:\/\/api\.stripe\.com\/v1\/charges\?/);
    return new Response(JSON.stringify({ data: [{ id: "ch_1", amount, amount_refunded: 500, currency: "usd", status: "succeeded" }], has_more: false }));
  }) as typeof fetch;

before(async () => {
  const mk = async (n: string) => (await admin.auth.admin.createUser({ email: `revenue-${n}-${run}@example.test`, email_confirm: true })).data.user!.id;
  [owner, other] = await Promise.all([mk("owner"), mk("other")]);
  await admin.from("claims").insert({ slug, user_id: owner, github_login: "x", repo: "x/r", permission: "owner", source_url: "https://api.github.com/repos/x/r" });
});

after(async () => {
  await admin.from("claims").delete().eq("slug", slug);
  for (const id of [owner, other]) await admin.auth.admin.deleteUser(id);
});

test("a secret key, a test key, or someone else's card is refused before anything is stored", async () => {
  assert.equal((await saveKey(slug, owner, "sk_live_51Abc0000000000000000", stripe(1000))).ok, false);
  assert.equal((await saveKey(slug, owner, "rk_test_51Abc0000000000000000", stripe(1000))).ok, false);
  assert.equal((await saveKey(slug, other, KEY, stripe(1000))).ok, false, "not the claimant");
  assert.equal((await admin.from("market_values").select("slug").eq("slug", slug)).data?.length, 0);
});

test("the key is stored sealed with the revenue; a re-read opens it on the server; one delete removes everything", async () => {
  assert.deepEqual(await saveKey(slug, owner, KEY, stripe(10_000)), { ok: true, note: "Read. The key is stored encrypted." });
  const row = (await admin.from("market_values").select("*").eq("slug", slug).single()).data!;
  assert.equal(String(row.key_ciphertext).includes(KEY.slice(8)), false, "never stored in the clear");
  assert.match(row.key_ciphertext, /^v1\./);
  assert.deepEqual(row.revenue, [{ currency: "usd", gross: 10000, refunds: 500, net: 9500, charges: 1 }]);
  assert.equal(row.shown, false, "hidden until the builder shows it");

  assert.equal((await rereadRevenue(slug, owner, stripe(20_000))).ok, true);
  assert.equal((await admin.from("market_values").select("revenue").eq("slug", slug).single()).data!.revenue[0].net, 19_500);

  assert.equal((await setScenario(slug, owner, 60, true)).ok, false, "a multiple over 50 is refused");
  assert.equal((await setScenario(slug, owner, 2.5, true)).ok, true);
  const anon = createClient(url, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, opts);
  assert.equal((await anon.rpc("market_scenario", { p_slug: slug })).data[0].multiple, 2.5);

  assert.equal((await deleteMarketValue(slug, other)).ok, true, "a stranger's delete runs");
  assert.equal((await admin.from("market_values").select("slug").eq("slug", slug)).data?.length, 1, "but removes nothing of yours");
  assert.equal((await deleteMarketValue(slug, owner)).ok, true);
  assert.equal((await admin.from("market_values").select("slug").eq("slug", slug)).data?.length, 0, "key and numbers gone together");
  assert.deepEqual((await anon.rpc("market_scenario", { p_slug: slug })).data, []);
});
