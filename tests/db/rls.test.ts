// RLS against the local Supabase stack: anon and a second user cannot read or write what they should not.
// Needs `npm run db:start`; run with `npm run test:db` (reads .env.local). Not part of `npm test`.
import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!;
if (!url || !anonKey || !serviceKey) throw new Error("Start the stack and write .env.local first (docs/SUPABASE.md).");

const opts = { auth: { persistSession: false, autoRefreshToken: false } };
const admin = createClient(url, serviceKey, opts);
const anon = createClient(url, anonKey, opts);
const run = Date.now();
const users: string[] = [];

// A signed-in client through the real magic-link path: the admin API mints the link, the client verifies its token hash.
async function signIn(name: string): Promise<{ db: SupabaseClient; id: string }> {
  const email = `${name}-${run}@example.test`;
  const { data, error } = await admin.auth.admin.generateLink({ type: "magiclink", email });
  if (error) throw error;
  users.push(data.user.id);
  const db = createClient(url, anonKey, opts);
  const { error: e2 } = await db.auth.verifyOtp({ token_hash: data.properties.hashed_token, type: "email" });
  if (e2) throw e2;
  return { db, id: data.user.id };
}

let a: Awaited<ReturnType<typeof signIn>>; // owner
let b: Awaited<ReturnType<typeof signIn>>; // second user
let c: Awaited<ReturnType<typeof signIn>>; // third user
let ideaId = "";

before(async () => {
  [a, b, c] = await Promise.all([signIn("owner"), signIn("second"), signIn("third")]);
  const { data, error } = await a.db
    .from("ideas")
    .insert({ title: "Recipe scaler", source_chat: "Scaling recipes", first_mentioned: "2026-03-14", chats: 2 })
    .select()
    .single();
  if (error) throw error;
  ideaId = data.id;
});

after(async () => {
  await admin.from("claims").delete().like("slug", `rls-${run}%`);
  for (const id of users) await admin.auth.admin.deleteUser(id);
});

const title = async () => (await admin.from("ideas").select("title").eq("id", ideaId).single()).data?.title;

test("ideas: the owner reads and writes their own; anon and a second user can't", async () => {
  assert.equal((await a.db.from("ideas").select("id").eq("id", ideaId)).data?.length, 1);

  assert.ok((await anon.from("ideas").select("id")).error, "anon select is refused");
  assert.ok((await anon.from("ideas").insert({ title: "x" })).error, "anon insert is refused");

  assert.deepEqual((await b.db.from("ideas").select("id").eq("id", ideaId)).data, []);
  await b.db.from("ideas").update({ title: "Stolen" }).eq("id", ideaId);
  await b.db.from("ideas").delete().eq("id", ideaId);
  assert.equal(await title(), "Recipe scaler");
  assert.ok((await b.db.from("ideas").insert({ title: "Planted", user_id: a.id })).error, "can't insert as someone else");
});

test("ideas: a stranger sees a published idea only through idea_card, with hidden fields masked", async () => {
  assert.deepEqual((await anon.rpc("idea_card", { p_id: ideaId })).data, [], "unpublished is invisible");
  await a.db.from("ideas").update({ published: true, hide_title: true }).eq("id", ideaId);
  const { data } = await anon.rpc("idea_card", { p_id: ideaId });
  assert.equal(data.length, 1);
  assert.equal(data[0].title, null, "hidden title never leaves the database");
  assert.equal("source_chat" in data[0], false, "the chat title is owner only");
  assert.equal(data[0].interested, 0);
  await a.db.from("ideas").update({ hide_title: false }).eq("id", ideaId);
  assert.equal((await anon.rpc("idea_card", { p_id: ideaId })).data[0].title, "Recipe scaler");
});

test("votes: one per account, never on your own idea; answers reach only the voter and the idea owner", async () => {
  assert.ok((await anon.from("votes").insert({ idea_id: ideaId })).error, "anon can't vote");
  assert.ok((await a.db.from("votes").insert({ idea_id: ideaId })).error, "the owner can't vote on their own idea");

  const vote = { idea_id: ideaId, problem: "I scale bread recipes", workaround: "A spreadsheet", will_test: true, beta_email: "b@example.test" };
  assert.equal((await b.db.from("votes").insert(vote)).error, null);
  assert.ok((await b.db.from("votes").insert({ idea_id: ideaId })).error, "a second vote from the same account is refused");
  assert.equal((await anon.rpc("idea_card", { p_id: ideaId })).data[0].interested, 1);

  const owner = (await a.db.from("votes").select("problem, beta_email").eq("idea_id", ideaId)).data;
  assert.deepEqual(owner, [{ problem: "I scale bread recipes", beta_email: "b@example.test" }], "the owner sees the answers");
  assert.equal((await b.db.from("votes").select("problem").eq("idea_id", ideaId)).data?.length, 1, "the voter sees their own");
  assert.deepEqual((await c.db.from("votes").select("problem").eq("idea_id", ideaId)).data, [], "a third user sees nothing");
  assert.ok((await anon.from("votes").select("problem")).error, "anon sees nothing");

  await c.db.from("votes").update({ problem: "Changed" }).eq("idea_id", ideaId);
  await c.db.from("votes").delete().eq("idea_id", ideaId);
  assert.equal((await admin.from("votes").select("problem").eq("idea_id", ideaId).single()).data?.problem, "I scale bread recipes");
});

test("votes: an unpublished idea takes no votes", async () => {
  const { data } = await a.db.from("ideas").insert({ title: "Private one" }).select().single();
  assert.ok((await c.db.from("votes").insert({ idea_id: data!.id })).error);
});

test("pledges: only the owner pledges, in the future, with evidence to check; the outcome is server-only", async () => {
  const soon = new Date(Date.now() + 60_000).toISOString();
  assert.ok((await a.db.from("pledges").insert({ idea_id: ideaId, due_at: soon })).error, "needs a repo or a live URL");
  assert.ok((await a.db.from("pledges").insert({ idea_id: ideaId, due_at: "2020-01-01T00:00:00Z", live_url: "https://example.com" })).error, "past deadline");
  assert.ok((await b.db.from("pledges").insert({ idea_id: ideaId, due_at: soon, live_url: "https://example.com" })).error, "not your idea");
  assert.ok(
    (await a.db.from("pledges").insert({ idea_id: ideaId, due_at: soon, live_url: "https://example.com", outcome: "shipped" })).error,
    "the owner can't write the outcome",
  );
  assert.equal((await a.db.from("pledges").insert({ idea_id: ideaId, due_at: soon, live_url: "https://example.com" })).error, null);

  assert.ok((await a.db.from("pledges").update({ due_at: "2030-01-01T00:00:00Z" }).eq("idea_id", ideaId)).error, "the date can't move");
  assert.ok((await a.db.from("pledges").update({ outcome: "shipped" }).eq("idea_id", ideaId)).error, "nor the outcome");
  assert.ok((await anon.from("pledges").select("idea_id")).error, "anon reads only through idea_card");
  assert.deepEqual((await b.db.from("pledges").select("idea_id").eq("idea_id", ideaId)).data, []);
  await b.db.from("pledges").delete().eq("idea_id", ideaId);
  assert.equal((await anon.rpc("idea_card", { p_id: ideaId })).data[0].pledge_live_url, "https://example.com");

  await a.db.from("pledges").delete().eq("idea_id", ideaId);
  assert.equal((await admin.from("pledges").select("idea_id").eq("idea_id", ideaId)).data?.length, 0, "withdrawn before the deadline");
});

test("claims: only the server writes a claim; the claimant alone removes the card, and anyone can see that it is removed", async () => {
  const slug = `rls-${run}`;
  const claim = { slug, user_id: a.id, github_login: "owner", repo: "owner/app", permission: "owner", source_url: "https://api.github.com/repos/owner/app" };
  assert.ok((await a.db.from("claims").insert(claim)).error, "a user can't claim by writing the row");
  assert.ok((await anon.from("claims").select("slug")).error);
  assert.equal((await admin.from("claims").insert(claim)).error, null);

  assert.equal((await a.db.from("claims").select("slug").eq("slug", slug)).data?.length, 1);
  assert.deepEqual((await b.db.from("claims").select("slug").eq("slug", slug)).data, []);
  await b.db.from("claims").update({ removed_at: new Date().toISOString() }).eq("slug", slug);
  assert.equal((await anon.rpc("removed_cards")).data?.includes(slug), false, "a second user can't remove it");

  assert.ok((await a.db.from("claims").update({ github_login: "someone" }).eq("slug", slug)).error, "only removed_at is writable");
  assert.equal((await a.db.from("claims").update({ removed_at: new Date().toISOString() }).eq("slug", slug)).error, null);
  assert.equal((await anon.rpc("removed_cards")).data?.includes(slug), true);
});
