import { test } from "node:test";
import assert from "node:assert/strict";
import { verifyClaim } from "../lib/claims.ts";

// GitHub, faked: /user answers with the token's login, /repos/<repo> with owner and the token's permissions.
function github(login: string, repo: { owner: string; admin: boolean } | null) {
  return (async (input: string | URL | Request, init?: RequestInit) => {
    const url = String(input);
    assert.equal(new Headers(init?.headers).get("authorization"), "Bearer user-token", "uses the signed-in user's own token");
    if (url === "https://api.github.com/user") return new Response(JSON.stringify({ login }));
    if (!repo) return new Response(JSON.stringify({ message: "Not Found" }), { status: 404 });
    return new Response(JSON.stringify({ owner: { login: repo.owner }, permissions: { admin: repo.admin, push: true, pull: true } }));
  }) as typeof fetch;
}

test("the repo's owner can claim it, whatever the letter case", async () => {
  const r = await verifyClaim("CJPais/Handy", "user-token", github("cjpais", { owner: "cjpais", admin: true }));
  assert.deepEqual(r, { ok: true, login: "cjpais", permission: "owner", source_url: "https://api.github.com/repos/CJPais/Handy" });
});

test("an admin of an organization's repo can claim it", async () => {
  const r = await verifyClaim("acme/app", "user-token", github("maker", { owner: "acme", admin: true }));
  assert.equal(r.ok && r.permission, "admin");
});

test("a collaborator with push but not admin can't", async () => {
  const r = await verifyClaim("acme/app", "user-token", github("helper", { owner: "acme", admin: false }));
  assert.equal(r.ok, false);
  assert.match(!r.ok ? r.reason : "", /owner or an admin/);
});

test("a repo GitHub can't find can't be claimed", async () => {
  const r = await verifyClaim("acme/gone", "user-token", github("maker", null));
  assert.equal(r.ok, false);
});

test("no GitHub token, no claim", async () => {
  const r = await verifyClaim("acme/app", "", github("maker", { owner: "maker", admin: true }));
  assert.equal(r.ok, false);
});

test("an unreadable removed-cards list fails closed in production, open locally", async () => {
  const keep = { url: process.env.NEXT_PUBLIC_SUPABASE_URL, key: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY, strict: process.env.REMOVALS_STRICT };
  process.env.NEXT_PUBLIC_SUPABASE_URL = "http://127.0.0.1:59999"; // nothing listens here
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = "test";
  const errorLog = console.error;
  console.error = () => {};
  try {
    const { removedSlugs } = await import("../lib/claims.ts");
    delete process.env.REMOVALS_STRICT;
    assert.equal((await removedSlugs()).size, 0);
    process.env.REMOVALS_STRICT = "1";
    await assert.rejects(removedSlugs(), /removed-cards list could not be read/);
  } finally {
    console.error = errorLog;
    for (const [k, v] of [["NEXT_PUBLIC_SUPABASE_URL", keep.url], ["NEXT_PUBLIC_SUPABASE_ANON_KEY", keep.key], ["REMOVALS_STRICT", keep.strict]] as const)
      v === undefined ? delete process.env[k] : (process.env[k] = v);
  }
});
