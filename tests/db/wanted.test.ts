// Wanted board, Bounty claimed links and market value against the local Supabase stack (docs/WANTED-RULES.md).
// RLS: anon and a second user cannot read or write what they should not. With BASE_URL set, also the API and pages.
// Needs `npm run db:start` and an empty wanted_scans table (a fresh `npm run db:reset`). Run with `npm run test:db`.
import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

const BASE = process.env.BASE_URL;
const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!;
if (!url || !anonKey || !serviceKey) throw new Error("Start the stack and write .env.local first (docs/SUPABASE.md).");

const opts = { auth: { persistSession: false, autoRefreshToken: false } };
const admin = createClient(url, serviceKey, opts);
const anon = createClient(url, anonKey, opts);
const run = Date.now();
const users: string[] = [];
const T = `zz-test-${run}`; // a token only this run uses, so its counts are exactly ours
const U = `zz-other-${run}`;

async function signIn(name: string): Promise<{ db: SupabaseClient; id: string; hash: string }> {
  const { data, error } = await admin.auth.admin.generateLink({ type: "magiclink", email: `wanted-${name}-${run}@example.test` });
  if (error) throw error;
  users.push(data.user.id);
  const db = createClient(url, anonKey, opts);
  const { error: e2 } = await db.auth.verifyOtp({ token_hash: data.properties.hashed_token, type: "email" });
  if (e2) throw e2;
  return { db, id: data.user.id, hash: data.properties.hashed_token };
}

// Accounts that only contribute: the server writes their rows, so they never need a session.
async function account(name: string) {
  const { data, error } = await admin.auth.admin.createUser({ email: `wanted-${name}-${run}@example.test`, email_confirm: true });
  if (error) throw error;
  users.push(data.user.id);
  return data.user.id;
}
// Saved in the past, in order, so the batch rule sees exactly this order.
const save = (user_id: string, tokens: string[], i: number) =>
  admin.from("wanted_scans").upsert({ user_id, tokens, saved_at: new Date(Date.UTC(2001, 0, 1, 0, 0, i)).toISOString() });
const board = async () => (await anon.rpc("wanted_board")).data as { macs: number; apps: { token: string; macs: number }[] };
const macsOf = async (token: string) => (await board()).apps.find((a) => a.token === token)?.macs ?? null;

let a: Awaited<ReturnType<typeof signIn>>; // owner
let b: Awaited<ReturnType<typeof signIn>>; // second user
const crowd: string[] = [];

before(async () => {
  const { count } = await admin.from("wanted_scans").select("*", { count: "exact", head: true });
  if (count) throw new Error(`wanted_scans holds ${count} rows; these tests count from zero. Run npm run db:reset.`);
  [a, b] = await Promise.all([signIn("owner"), signIn("second")]);
  for (let i = 0; i < 11; i++) crowd.push(await account(`crowd${i}`));
});

after(async () => {
  await admin.from("claims").delete().like("slug", `wanted-${run}%`);
  for (const id of users) await admin.auth.admin.deleteUser(id);
});

test("wanted_scans: only the server writes; the owner reads and withdraws their own; anon and a second user can't", async () => {
  assert.ok((await anon.from("wanted_scans").select("user_id")).error, "anon select is refused");
  assert.ok((await anon.from("wanted_scans").insert({ user_id: a.id, tokens: ["sketch"] })).error, "anon insert is refused");
  assert.ok((await a.db.from("wanted_scans").insert({ user_id: a.id, tokens: ["sketch"] })).error, "a browser can't write its own list");

  assert.equal((await admin.from("wanted_scans").insert({ user_id: a.id, tokens: ["sketch"] })).error, null);
  assert.deepEqual((await a.db.from("wanted_scans").select("tokens")).data, [{ tokens: ["sketch"] }]);
  assert.ok((await a.db.from("wanted_scans").update({ tokens: ["sketch", "setapp"] }).eq("user_id", a.id)).error, "no edits from the browser");

  assert.deepEqual((await b.db.from("wanted_scans").select("tokens")).data, [], "a second user sees nothing");
  await b.db.from("wanted_scans").delete().eq("user_id", a.id);
  assert.equal((await admin.from("wanted_scans").select("user_id").eq("user_id", a.id)).data?.length, 1, "nor deletes it");

  assert.equal((await a.db.from("wanted_scans").delete().eq("user_id", a.id)).error, null);
  assert.equal((await admin.from("wanted_scans").select("user_id").eq("user_id", a.id)).data?.length, 0, "withdrawn at once");
});

test("wanted_scans: one list per account, each token once, at most 20, cask-shaped only", async () => {
  const id = crowd[0];
  assert.ok((await admin.from("wanted_scans").insert({ user_id: id, tokens: ["sketch", "sketch"] })).error, "repeats refused");
  assert.ok((await admin.from("wanted_scans").insert({ user_id: id, tokens: [] })).error, "empty refused");
  assert.ok((await admin.from("wanted_scans").insert({ user_id: id, tokens: ["My Secret App"] })).error, "names refused");
  assert.ok((await admin.from("wanted_scans").insert({ user_id: id, tokens: Array.from({ length: 21 }, (_, i) => `app${i}`) })).error, "21 refused");
  assert.equal((await admin.from("wanted_scans").insert({ user_id: id, tokens: ["1password"] })).error, null);
  assert.ok((await admin.from("wanted_scans").insert({ user_id: id, tokens: ["sketch"] })).error, "a second list for the same account is refused");
  await admin.from("wanted_scans").delete().eq("user_id", id);
});

test("wanted_board: nothing under 10 Macs, counts move in batches of 10, a withdrawal hides the app again", async () => {
  for (let i = 0; i < 9; i++) await save(crowd[i], [T], i);
  assert.deepEqual(await board(), { macs: 0, apps: [] }, "9 Macs: nothing is released");
  await save(crowd[9], [T, U], 9);
  assert.deepEqual(await board(), { macs: 10, apps: [{ token: T, macs: 10 }] }, "10 Macs: the card shows; U, on 1 Mac, does not");

  await save(crowd[10], [T], 10);
  assert.equal(await macsOf(T), 10, "an 11th Mac moves no public number until the next batch of 10");
  assert.equal((await board()).macs, 10);

  await admin.from("wanted_scans").delete().eq("user_id", crowd[0]);
  assert.equal(await macsOf(T), 10, "the 11th fills the batch again");
  await admin.from("wanted_scans").delete().eq("user_id", crowd[1]);
  assert.deepEqual(await board(), { macs: 0, apps: [] }, "9 left: back to nothing");
  await save(crowd[0], [T], 0);
  await save(crowd[1], [T], 1);
});

test("wanted_scans: deleting the account deletes its list", async () => {
  const id = await account("leaver");
  await admin.from("wanted_scans").insert({ user_id: id, tokens: [U] });
  await admin.auth.admin.deleteUser(id);
  assert.equal((await admin.from("wanted_scans").select("user_id").eq("user_id", id)).data?.length, 0);
});

test("bounty_links: only the card's claimant links it, only to a Wanted card on the board; anyone reads it through bounty_links()", async () => {
  const mine = `wanted-${run}-a`;
  const theirs = `wanted-${run}-b`;
  const claim = (slug: string, user_id: string) => ({ slug, user_id, github_login: "x", repo: "x/y", permission: "owner", source_url: "https://api.github.com/repos/x/y" });
  await admin.from("claims").insert([claim(mine, a.id), claim(theirs, b.id)]);
  assert.equal(await macsOf(T), 10);

  assert.ok((await anon.from("bounty_links").insert({ slug: mine, wanted_token: T })).error, "anon can't link");
  assert.ok((await a.db.from("bounty_links").insert({ slug: theirs, wanted_token: T })).error, "not your card");
  assert.ok((await a.db.from("bounty_links").insert({ slug: mine, wanted_token: U })).error, "U is not on the board");
  assert.ok((await a.db.from("bounty_links").insert({ slug: mine, wanted_token: T, user_id: b.id })).error, "can't link as someone else");
  assert.equal((await a.db.from("bounty_links").insert({ slug: mine, wanted_token: T })).error, null);

  assert.ok((await anon.from("bounty_links").select("slug")).error, "strangers never read the table");
  assert.deepEqual((await b.db.from("bounty_links").select("slug")).data, [], "a second user sees nothing");
  await b.db.from("bounty_links").delete().eq("slug", mine);
  const pub = ((await anon.rpc("bounty_links")).data as { slug: string; wanted_token: string; claim_source_url: string }[]).filter((l) => l.slug === mine);
  assert.deepEqual(pub.map((l) => [l.wanted_token, l.claim_source_url]), [[T, "https://api.github.com/repos/x/y"]]);
  assert.equal("user_id" in ((await anon.rpc("bounty_links")).data[0] ?? {}), false, "never who");

  await admin.from("claims").update({ removed_at: new Date().toISOString() }).eq("slug", mine);
  assert.equal(((await anon.rpc("bounty_links")).data as { slug: string }[]).some((l) => l.slug === mine), false, "a removed card shows no link");
  await admin.from("claims").update({ removed_at: null }).eq("slug", mine);

  assert.equal((await a.db.from("bounty_links").delete().eq("slug", mine)).error, null);
  assert.equal(((await anon.rpc("bounty_links")).data as { slug: string }[]).some((l) => l.slug === mine), false, "unlinked");
});

test("market_values: no client reads the key; the owner reads only the numbers; strangers see only what the builder shows", async () => {
  const slug = `wanted-${run}-m`;
  await admin.from("claims").insert({ slug, user_id: a.id, github_login: "x", repo: "x/m", permission: "owner", source_url: "https://api.github.com/repos/x/m" });
  const row = {
    slug,
    user_id: a.id,
    key_ciphertext: "v1.aaaa.bbbb.cccc",
    revenue: [{ currency: "usd", gross: 120000, refunds: 2000, net: 118000, charges: 40 }],
    period_start: "2025-11-01",
    period_end: "2026-11-01",
    read_at: new Date().toISOString(),
  };
  assert.ok((await a.db.from("market_values").insert(row)).error, "a browser can't store a key");
  assert.equal((await admin.from("market_values").insert(row)).error, null);

  assert.ok((await a.db.from("market_values").select("key_ciphertext")).error, "not even the owner reads the stored key");
  assert.ok((await a.db.from("market_values").select("*")).error, "nor through select *");
  assert.deepEqual((await a.db.from("market_values").select("revenue, shown").eq("slug", slug)).data, [{ revenue: row.revenue, shown: false }]);
  assert.deepEqual((await b.db.from("market_values").select("revenue").eq("slug", slug)).data, [], "a second user sees nothing");
  assert.ok((await anon.from("market_values").select("revenue")).error, "anon sees nothing");
  assert.ok((await a.db.from("market_values").update({ shown: true }).eq("slug", slug)).error, "writes go through the server");
  await a.db.from("market_values").delete().eq("slug", slug);
  await b.db.from("market_values").delete().eq("slug", slug);
  assert.equal((await admin.from("market_values").select("slug").eq("slug", slug)).data?.length, 1);

  assert.deepEqual((await anon.rpc("market_scenario", { p_slug: slug })).data, [], "hidden until the builder shows it");
  await admin.from("market_values").update({ shown: true, multiple: 2.5 }).eq("slug", slug);
  const [pub] = (await anon.rpc("market_scenario", { p_slug: slug })).data;
  assert.deepEqual(pub.revenue, row.revenue);
  assert.equal(pub.multiple, 2.5);
  assert.equal("key_ciphertext" in pub, false);

  await admin.from("claims").update({ removed_at: new Date().toISOString() }).eq("slug", slug);
  assert.deepEqual((await anon.rpc("market_scenario", { p_slug: slug })).data, [], "a removed card shows nothing");
  await admin.from("claims").delete().eq("slug", slug);
  assert.equal((await admin.from("market_values").select("slug").eq("slug", slug)).data?.length, 0, "the key goes with the claim");
});

// ---------- Through the running app (BASE_URL) ----------

// A session cookie through the real magic-link landing route.
async function cookieFor(name: string) {
  const { data } = await admin.auth.admin.generateLink({ type: "magiclink", email: `wanted-${name}-${run}@example.test` });
  users.push(data.user!.id);
  const r = await fetch(`${BASE}/auth/confirm?token_hash=${data.properties!.hashed_token}&type=email&next=/wanted/mine`, { redirect: "manual" });
  assert.equal(r.status, 303);
  return { id: data.user!.id, cookie: r.headers.getSetCookie().map((c) => c.split(";")[0]).join("; ") };
}
const api = (cookie: string, init: RequestInit = {}) => fetch(`${BASE}/api/wanted`, { ...init, headers: { cookie, ...(init.headers ?? {}) } });
const post = (cookie: string, body: unknown) => api(cookie, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });

test("the opt-in: signed out is refused, picks and unpriced apps are refused, a scan's list is saved once and withdrawn", { skip: !BASE }, async () => {
  const me = await cookieFor("api");
  assert.equal((await post("", { source: "scan", tokens: ["sketch"] })).status, 401);
  assert.equal((await api(me.cookie, { method: "POST", body: "source=scan&tokens=sketch", headers: { "content-type": "application/x-www-form-urlencoded" } })).status, 415);
  assert.equal((await post(me.cookie, { source: "pick", tokens: ["sketch"] })).status, 400, "hand-picked apps never count");
  assert.equal((await post(me.cookie, { source: "scan", tokens: ["sketch", "maccy"] })).status, 400, "maccy has no Wanted price");

  assert.equal((await post(me.cookie, { source: "scan", tokens: ["sketch"] })).status, 200);
  assert.equal((await post(me.cookie, { source: "scan", tokens: ["sketch", "1password"] })).status, 200);
  const rows = (await admin.from("wanted_scans").select("tokens").eq("user_id", me.id)).data;
  assert.deepEqual(rows, [{ tokens: ["1password", "sketch"] }], "a new scan replaces the last: one list per account");
  assert.deepEqual(((await (await api(me.cookie)).json()) as { tokens: string[] }).tokens, ["1password", "sketch"]);
  assert.match(await (await fetch(`${BASE}/wanted/mine`, { headers: { cookie: me.cookie } })).text(), /Counted since/);

  assert.equal((await api(me.cookie, { method: "DELETE" })).status, 200);
  assert.equal((await admin.from("wanted_scans").select("user_id").eq("user_id", me.id)).data?.length, 0);
  assert.equal((await fetch(`${BASE}/wanted/mine`, { redirect: "manual" })).status, 307, "signed out, it sends you to sign in");
});

test("a Wanted card appears at 10 Macs with its math, receipts and share image; a builder's open-source link shows on it", { skip: !BASE }, async () => {
  assert.equal((await fetch(`${BASE}/wanted/sketch`)).status, 404, "no card under 10 Macs");
  assert.equal((await fetch(`${BASE}/wanted/sketch/og`)).status, 404);
  for (let i = 0; i < 10; i++) await save(crowd[i], [T, "sketch"], i);

  const page = await (await fetch(`${BASE}/wanted/sketch`)).text();
  assert.match(page, /\$1,200/, "10 Macs × $120");
  assert.match(page, /10 of 10/);
  assert.match(page, /https:\/\/www\.sketch\.com\/pricing\//);
  assert.doesNotMatch(page, /should build|—/);
  assert.match(await (await fetch(`${BASE}/wanted`)).text(), /Sketch[\s\S]*\$1,200/);
  assert.equal((await fetch(`${BASE}/wanted/sketch/og`)).headers.get("content-type"), "image/png");
  assert.equal((await fetch(`${BASE}/wanted/1password`)).status, 404);

  // The builder of Maccy (MIT) claims it and links it from the claim page's own table, through RLS.
  const builder = await cookieFor("builder");
  await admin.from("claims").delete().eq("slug", "maccy");
  await admin.from("claims").insert({ slug: "maccy", user_id: builder.id, github_login: "p0deje", repo: "p0deje/Maccy", permission: "owner", source_url: "https://api.github.com/repos/p0deje/Maccy" });
  try {
    const claimPage = await (await fetch(`${BASE}/auth/claim/maccy`, { headers: { cookie: builder.cookie } })).text();
    assert.match(claimPage, /Bounty claimed/);
    assert.match(claimPage, /<option value="sketch">Sketch<\/option>/);
    // Market value ships after launch (DECISIONS.md #30): the section shows only on a server that set REVENUE_KEY_SECRET.
    // BASE is a separate server process, so read the flag it would use from MARKET_VALUE_ON when the test runs.
    if (process.env.MARKET_VALUE_ON === "1") assert.match(claimPage, /Market value scenario/);
    else assert.doesNotMatch(claimPage, /Market value scenario/);
    assert.match(claimPage, /No money is involved in any form/);

    const { data } = await admin.auth.admin.generateLink({ type: "magiclink", email: `wanted-builder-${run}@example.test` });
    const db = createClient(url, anonKey, opts);
    await db.auth.verifyOtp({ token_hash: data.properties!.hashed_token, type: "email" });
    assert.equal((await db.from("bounty_links").insert({ slug: "maccy", wanted_token: "sketch" })).error, null);
    const linked = await (await fetch(`${BASE}/wanted/sketch`)).text();
    assert.match(linked, /Maccy[\s\S]*MIT license\. Bounty claimed/);
    assert.match(linked, /No money is involved in any form/);
  } finally {
    await admin.from("claims").delete().eq("slug", "maccy");
  }
});
