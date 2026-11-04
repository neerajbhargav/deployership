// End to end through the running app: magic link via the local mail catcher, public idea card, the 1-minute pledge,
// and a removed card. Needs the stack and the app: BASE_URL=http://localhost:3112 npm run test:db (about 70 s).
import { after, test } from "node:test";
import assert from "node:assert/strict";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

const BASE = process.env.BASE_URL;
const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
const opts = { auth: { persistSession: false, autoRefreshToken: false } };
const admin = createClient(url, process.env.SUPABASE_SERVICE_ROLE_KEY!, opts);
const mail = process.env.MAILPIT_URL ?? "http://127.0.0.1:54324";
const run = Date.now();
const users: string[] = [];

after(async () => {
  await admin.from("claims").delete().eq("slug", "handy");
  for (const id of users) await admin.auth.admin.deleteUser(id);
});

async function owner(): Promise<SupabaseClient> {
  const { data } = await admin.auth.admin.generateLink({ type: "magiclink", email: `flow-${run}@example.test` });
  users.push(data.user!.id);
  const db = createClient(url, anonKey, opts);
  await db.auth.verifyOtp({ token_hash: data.properties!.hashed_token, type: "email" });
  return db;
}

test("magic link: ask on the sign-in form, open the emailed link, land on the board signed in", { skip: !BASE }, async () => {
  const email = `magic-${run}@example.test`;
  const sent = await fetch(`${BASE}/auth/email`, { method: "POST", body: new URLSearchParams({ email, next: "/ideas" }), redirect: "manual" });
  assert.equal(sent.status, 303);
  assert.match(sent.headers.get("location")!, /\/auth\/sign-in\?sent=1/);

  let html = "";
  for (let k = 0; k < 20 && !html; k++) {
    const found = await (await fetch(`${mail}/api/v1/search?query=${encodeURIComponent(`to:"${email}"`)}`)).json();
    if (found.messages?.length) html = (await (await fetch(`${mail}/api/v1/message/${found.messages[0].ID}`)).json()).HTML;
    else await new Promise((r) => setTimeout(r, 250));
  }
  const link = /href="([^"]+)"/.exec(html)?.[1].replace(/&amp;/g, "&");
  assert.ok(link?.startsWith(`${BASE}/auth/confirm?token_hash=`), "the email links to /auth/confirm");

  const confirm = await fetch(link!, { redirect: "manual" });
  assert.equal(confirm.status, 303);
  assert.equal(new URL(confirm.headers.get("location")!).pathname, "/ideas");
  const cookie = confirm.headers.getSetCookie().map((c) => c.split(";")[0]).join("; ");
  assert.match(cookie, /sb-[\w-]+-auth-token/);

  const board = await fetch(`${BASE}/ideas`, { headers: { cookie }, redirect: "manual" });
  assert.equal(board.status, 200);
  assert.match(await board.text(), /Your ideas/);
  const { data } = await admin.auth.admin.listUsers();
  users.push(data.users.find((u) => u.email === email)!.id);

  assert.equal((await fetch(`${BASE}/ideas`, { redirect: "manual" })).status, 307, "signed out, the board sends you to sign in");
});

test("a published idea has a public card and share image; a hidden title appears in neither; unpublished is gone", { skip: !BASE }, async () => {
  const db = await owner();
  const { data: idea } = await db.from("ideas").insert({ title: `Recipe scaler ${run}`, published: true, hide_title: true }).select().single();
  const page = await (await fetch(`${BASE}/i/${idea.id}`)).text();
  assert.match(page, /Unshipped project/);
  assert.equal(page.includes(`Recipe scaler ${run}`), false);
  assert.match(page, /0<\/p>|people are interested/);
  const og = await fetch(`${BASE}/i/${idea.id}/og`);
  assert.equal(og.headers.get("content-type"), "image/png");

  await db.from("ideas").update({ published: false }).eq("id", idea.id);
  assert.equal((await fetch(`${BASE}/i/${idea.id}`)).status, 404);
  assert.equal((await fetch(`${BASE}/i/${idea.id}/og`)).status, 404);
});

test("a pledge due in 1 minute produces the right card: shipped from a live URL, not shipped from a repo with no release", { skip: !BASE, timeout: 120_000 }, async () => {
  const db = await owner();
  const due = new Date(Date.now() + 61_000).toISOString();
  const make = async (title: string, pledge: Record<string, string>) => {
    const { data } = await db.from("ideas").insert({ title, published: true }).select().single();
    const { error } = await db.from("pledges").insert({ idea_id: data.id, due_at: due, ...pledge });
    assert.equal(error, null);
    return data.id as string;
  };
  const live = await make("Ships by link", { live_url: "https://example.com/" });
  const repo = await make("Ships by release", { repo: "octocat/Hello-World" }); // a public repo with no releases

  assert.match(await (await fetch(`${BASE}/i/${live}`)).text(), /Shipping by/);
  await new Promise((r) => setTimeout(r, Date.parse(due) - Date.now() + 1500));

  const shipped = await (await fetch(`${BASE}/i/${live}`)).text();
  assert.match(shipped, /Shipped/);
  assert.match(shipped, /HTTP 200/);
  const notShipped = await (await fetch(`${BASE}/i/${repo}`)).text();
  assert.match(notShipped, /Not shipped by/);
  assert.match(notShipped, /api\.github\.com\/repos\/octocat\/Hello-World\/releases/);

  const stored = (await admin.from("pledges").select("outcome, evidence, evaluated_at").in("idea_id", [live, repo])).data!;
  assert.deepEqual(stored.map((p) => p.outcome).sort(), ["not_shipped", "shipped"]);
  for (const p of stored) for (const e of p.evidence) assert.ok(e.source_url && e.fetched_at, "every fact keeps its source and read time");
});

test("a removed card answers 410 on its page, plain text and badge at once, and comes back when restored", { skip: !BASE }, async () => {
  const before = await fetch(`${BASE}/p/handy`);
  assert.equal(before.status, 200);
  const { data } = await admin.auth.admin.generateLink({ type: "magiclink", email: `builder-${run}@example.test` });
  users.push(data.user!.id);
  await admin.from("claims").upsert({ slug: "handy", user_id: data.user!.id, github_login: "cjpais", repo: "cjpais/Handy", permission: "owner", source_url: "https://api.github.com/repos/cjpais/Handy", removed_at: new Date().toISOString() });
  for (const path of ["/p/handy", "/p/handy.md", "/badge/handy.svg"]) assert.equal((await fetch(`${BASE}${path}`)).status, 410, path);
  assert.equal((await fetch(`${BASE}/p/stats`)).status, 200, "other cards are untouched");
  await admin.from("claims").update({ removed_at: null }).eq("slug", "handy");
  assert.equal((await fetch(`${BASE}/p/handy`)).status, 200);
});
