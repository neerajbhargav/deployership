import { test } from "node:test";
import assert from "node:assert/strict";
import { handle } from "../app/api/mcp/mcp.ts";

const ORIGIN = "http://test.local";
const post = (body: unknown) => handle(new Request(`${ORIGIN}/api/mcp`, { method: "POST", headers: { "content-type": "application/json" }, body: typeof body === "string" ? body : JSON.stringify(body) }));
const rpc = async (method: string, params?: unknown) => (await post({ jsonrpc: "2.0", id: 7, method, params })).json();
const tool = async (name: string, args: unknown) => (await rpc("tools/call", { name, arguments: args })).result;

test("initialize agrees on a protocol version and offers tools", async () => {
  const r = await rpc("initialize", { protocolVersion: "2025-06-18", capabilities: {}, clientInfo: { name: "test", version: "1" } });
  assert.equal(r.id, 7);
  assert.equal(r.result.protocolVersion, "2025-06-18");
  assert.equal(r.result.serverInfo.name, "deployership");
  assert.ok(r.result.capabilities.tools);
  const later = await rpc("initialize", { protocolVersion: "2099-01-01" });
  assert.match(later.result.protocolVersion, /^\d{4}-\d{2}-\d{2}$/);
  assert.notEqual(later.result.protocolVersion, "2099-01-01");
});

test("notifications get 202 with no body; unknown methods and bad JSON get JSON-RPC errors", async () => {
  const n = await post({ jsonrpc: "2.0", method: "notifications/initialized" });
  assert.equal(n.status, 202);
  assert.equal(await n.text(), "");
  assert.equal((await rpc("resources/list")).error.code, -32601);
  assert.equal((await (await post("{not json")).json()).error.code, -32700);
});

test("both tools are listed as read only", async () => {
  const { tools } = (await rpc("tools/list")).result;
  assert.deepEqual(tools.map((t: { name: string }) => t.name), ["search_apps", "get_card"]);
  for (const t of tools) assert.equal(t.annotations.readOnlyHint, true);
});

test("search_apps finds a card by what it does, with its tier, what the tier verifies, and receipts", async () => {
  const r = await tool("search_apps", { query: "speech to text" });
  const handy = r.structuredContent.apps.find((a: { slug: string }) => a.slug === "handy");
  assert.ok(handy, "handy is in the collection");
  assert.equal(handy.proof_page, `${ORIGIN}/p/handy`);
  assert.ok(handy.receipts.length > 0);
  for (const rc of handy.receipts) {
    assert.match(rc.source_url, /^https:\/\//);
    assert.match(rc.read_on, /^\d{4}-\d{2}-\d{2}$/);
  }
  assert.deepEqual(JSON.parse(r.content[0].text), r.structuredContent);
  assert.equal((await tool("search_apps", { query: "zzzz no such app" })).structuredContent.apps.length, 0);
});

test("get_card returns every fact with its source and read time, and never a safety verdict", async () => {
  const r = await tool("get_card", { slug: "handy" });
  assert.equal(r.isError, undefined);
  const card = r.structuredContent;
  assert.ok(card.facts.length >= 10);
  for (const f of card.facts) {
    assert.match(f.source_url, /^https:\/\//, f.name);
    assert.match(f.fetched_at, /^\d{4}-\d{2}-\d{2}T/, f.name);
  }
  assert.ok(["Common", "Foil", "Holo", "Gold", "Secret rare", "Not verified"].includes(card.tier));
  assert.doesNotMatch(r.content[0].text, /\bsafe(ty)?\b/i);
  const missing = await tool("get_card", { slug: "no-such-app" });
  assert.equal(missing.isError, true);
});

// Against a running server: BASE_URL=http://localhost:3113 npm test
const BASE = process.env.BASE_URL;
test("the endpoint answers JSON-RPC over HTTP POST and refuses GET", { skip: !BASE }, async () => {
  const r = await fetch(`${BASE}/api/mcp`, {
    method: "POST",
    headers: { "content-type": "application/json", accept: "application/json, text/event-stream" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/call", params: { name: "get_card", arguments: { slug: "handy" } } }),
  });
  assert.equal(r.status, 200);
  assert.match(r.headers.get("content-type") ?? "", /application\/json/);
  assert.equal((await r.json()).result.structuredContent.slug, "handy");
  assert.equal((await fetch(`${BASE}/api/mcp`)).status, 405);
});
