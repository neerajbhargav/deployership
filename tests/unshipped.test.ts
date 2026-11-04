import { test } from "node:test";
import assert from "node:assert/strict";
import { daysInProgress, decodeShare, encodeShare, IMPORT_PROMPT, NO_HISTORY_REPLY, parseImport, toProject, unshippedCard, type Project } from "../lib/unshipped.ts";

const idea = (over: Record<string, unknown> = {}) => ({
  title: "Recipe scaler",
  first_mentioned: "2026-03-14",
  source_chat: "Scaling recipes by servings",
  chats: 2,
  stage: "repo",
  has_code: true,
  cause_of_death: "scope_grew",
  ...over,
});
const wrap = (ideas: unknown[], over: Record<string, unknown> = {}) =>
  JSON.stringify({ deployership: "unshipped/v1", history_access: true, assistant: "ChatGPT", ideas, ...over });

test("reads the JSON block out of an assistant reply with prose and a code fence", () => {
  const reply = "Here is your JSON:\n```json\n" + wrap([idea()]) + "\n```\nLet me know if you need more.";
  const r = parseImport(reply);
  assert.equal(r.ok, true);
  if (!r.ok) return;
  assert.equal(r.ideas.length, 1);
  assert.equal(r.ideas[0].title, "Recipe scaler");
  assert.equal(r.assistant, "ChatGPT");
});

test("bad JSON names the line and column where it breaks", () => {
  const r = parseImport('{\n  "ideas": [\n    {"title": "A",}\n  ]\n}');
  assert.equal(r.ok, false);
  if (r.ok) return;
  assert.match(r.error, /line 3, column \d+/);
});

test("text without any JSON says what to paste", () => {
  const r = parseImport("I can't help with that.");
  assert.equal(r.ok, false);
  if (r.ok) return;
  assert.match(r.error, /no JSON/i);
});

test("JSON without an ideas list says so", () => {
  const r = parseImport('{"deployership": "unshipped/v1", "history_access": true, "items": []}');
  assert.equal(r.ok, false);
  if (r.ok) return;
  assert.match(r.error, /"ideas"/);
});

test("an assistant that cannot see past chats gets its own message, not an empty card", () => {
  const r = parseImport(wrap([], { history_access: false }));
  assert.equal(r.ok, false);
  if (r.ok) return;
  assert.match(r.error, /can't see your past chats/);
});

test("ideas without a date or a source chat title are dropped, with the reason", () => {
  const r = parseImport(
    wrap([
      idea(),
      idea({ title: "No date", first_mentioned: undefined }),
      idea({ title: "No chat", source_chat: "  " }),
      idea({ title: "Bad date", first_mentioned: "March 2026" }),
      idea({ title: "Future", first_mentioned: "2099-01-01" }),
      idea({ title: "Before AI chats", first_mentioned: "2019-05-01" }),
    ]),
    new Date("2026-10-31T12:00:00Z"),
  );
  assert.equal(r.ok, true);
  if (!r.ok) return;
  assert.deepEqual(r.ideas.map((i) => i.title), ["Recipe scaler"]);
  assert.deepEqual(
    r.dropped.map((d) => d.title),
    ["No date", "No chat", "Bad date", "Future", "Before AI chats"],
  );
  assert.match(r.dropped[0].reason, /date/);
  assert.match(r.dropped[1].reason, /chat title/);
});

test("stage synonyms are read, shipped projects are turned away, an old cause_of_death is ignored", () => {
  const r = parseImport(
    wrap([
      idea({ title: "Shipped one", stage: "Deployed", cause_of_death: null }),
      idea({ title: "Planned", stage: "planning" }),
      idea({ title: "Started", stage: "started" }),
      idea({ title: "Odd stage", stage: "dreaming" }),
      idea({ title: "Old cause", stage: "chat", cause_of_death: "boredom" }),
      idea({ title: "No count", chats: undefined }),
    ]),
  );
  assert.equal(r.ok, true);
  if (!r.ok) return;
  assert.match(r.dropped.find((d) => d.title === "Shipped one")?.reason ?? "", /Deployership card/);
  assert.equal(r.ideas.find((i) => i.title === "Planned")?.stage, "chat");
  assert.equal(r.ideas.find((i) => i.title === "Started")?.stage, "repo");
  assert.equal(r.ideas.find((i) => i.title === "Old cause")?.cause, null);
  assert.equal(r.ideas.find((i) => i.title === "No count")?.chats, 1);
  assert.match(r.dropped.find((d) => d.title === "Odd stage")?.reason ?? "", /stage "dreaming"/);
});

test("the same project listed twice is kept once", () => {
  const r = parseImport(wrap([idea(), idea({ title: "recipe Scaler " })]));
  assert.equal(r.ok, true);
  if (!r.ok) return;
  assert.equal(r.ideas.length, 1);
});

const project = (over: Partial<Project> = {}): Project => ({ title: "Recipe scaler", firstMentioned: "2026-03-14", chats: 6, stage: "building", hasCode: true, ...over });

test("days in progress count from the first chat, the first day included", () => {
  assert.equal(daysInProgress("2026-11-04", "2026-11-04"), 1);
  assert.equal(daysInProgress("2026-11-01", "2026-11-04"), 4);
  assert.equal(daysInProgress("2026-03-14", "2026-11-04"), 236);
});

test("an Unshipped card is one project, self-reported, with no cause of death and no builder type", () => {
  const card = unshippedCard(project(), { source: "ChatGPT, your chat history", date: "2026-11-04" });
  assert.equal(card.name, "Recipe scaler");
  assert.equal(card.provenance, "Self-reported");
  assert.equal(card.figure.amount, "236");
  assert.equal(card.figure.label, "Days in progress");
  assert.deepEqual(card.stats.map((st) => st.label), ["Stage", "Chats", "Code"]);
  assert.equal(card.figure.note, "Since Mar 2026");
  assert.equal(card.stats[0].value, "Building");
  assert.equal(card.stamp, "Not yet shipped");
  assert.ok(!JSON.stringify(card).match(/cause of death|builder type/i));
  assert.ok(card.receipts.every((r) => r.source.startsWith("Self-reported")));
  assert.equal(unshippedCard(project({ title: null }), { source: "x", date: "2026-11-04" }).name, "Unshipped project");
});

test("a share link carries one project, and a hidden title stays out of it", () => {
  const p = project({ title: "Pocket CRM 日本" });
  assert.deepEqual(decodeShare(encodeShare(p, false), "2026-11-04"), p);
  const hidden = encodeShare(p, true);
  assert.equal(decodeShare(hidden, "2026-11-04")?.title, null);
  assert.ok(!Buffer.from(hidden, "base64url").toString().includes("Pocket"));
  const r = parseImport(wrap([idea()]));
  assert.ok(r.ok && !encodeShare(toProject(r.ideas[0]), false).includes("Scaling"), "the chat title never travels");
});

const enc = (o: unknown) => Buffer.from(JSON.stringify(o)).toString("base64url");
const HOSTILE = ["__proto__", "constructor", "toString", "hasOwnProperty"];
const wire = (over: Record<string, unknown> = {}) => enc({ v: 2, t: "x", s: "building", f: "2026-03-14", c: 2, h: true, ...over });

test("a tampered share link is refused", () => {
  assert.equal(decodeShare("not base64 at all!"), null);
  assert.ok(decodeShare(wire(), "2026-11-04"));
  assert.equal(decodeShare(wire({ v: 1 }), "2026-11-04"), null);
  assert.equal(decodeShare(wire({ s: "live" }), "2026-11-04"), null, "a shipped project is not an Unshipped card");
  assert.equal(decodeShare(wire({ c: 0 }), "2026-11-04"), null);
  assert.equal(decodeShare(wire({ f: "2026-02-31" }), "2026-11-04"), null);
  assert.equal(decodeShare(wire({ f: "2099-01-01" }), "2026-11-04"), null);
  assert.equal(decodeShare(wire({ h: "yes" }), "2026-11-04"), null);
  assert.equal(decodeShare(wire({ t: "x".repeat(81) }), "2026-11-04"), null);
});

test("inherited object keys are never read as stages or aliases", () => {
  for (const key of HOSTILE) {
    assert.equal(decodeShare(wire({ s: key }), "2026-11-04"), null, `share stage ${key}`);
    const r = parseImport(wrap([idea({ title: "Stage", stage: key })]));
    assert.equal(r.ok, true);
    if (!r.ok) continue;
    assert.deepEqual(r.ideas, [], `import ${key}`);
    assert.equal(r.dropped.length, 1);
  }
});

test("impossible calendar dates are dropped", () => {
  const r = parseImport(wrap([idea({ title: "Feb 31", first_mentioned: "2026-02-31" }), idea({ title: "Leap", first_mentioned: "2024-02-29" })]));
  assert.equal(r.ok, true);
  if (!r.ok) return;
  assert.deepEqual(r.ideas.map((i) => i.title), ["Leap"]);
  assert.match(r.dropped[0].reason, /not a real date/);
});

test("the reply must carry the schema version and say whether history was visible", () => {
  const noVersion = parseImport(JSON.stringify({ history_access: true, ideas: [idea()] }));
  assert.equal(noVersion.ok, false);
  if (!noVersion.ok) assert.match(noVersion.error, /unshipped\/v1/);
  const noAccess = parseImport(JSON.stringify({ deployership: "unshipped/v1", ideas: [idea()] }));
  assert.equal(noAccess.ok, false);
  if (!noAccess.ok) assert.match(noAccess.error, /history_access/);
});

test("code shows only with code evidence, whatever the stage", () => {
  const r = parseImport(
    wrap([
      idea({ title: "Building, no code yet", stage: "building", has_code: false }),
      idea({ title: "Unsaid", stage: "chat", has_code: undefined }),
    ]),
  );
  assert.equal(r.ok, true);
  if (!r.ok) return;
  const card = unshippedCard(toProject(r.ideas[0]), { source: "x", date: "2026-11-04" });
  assert.equal(card.stats.find((st) => st.label === "Code")?.value, "Not yet");
  assert.equal(r.ideas.find((i) => i.title === "Unsaid")?.hasCode, false);
});

// Against a running server: BASE_URL=http://localhost:3107 npm test
const BASE = process.env.BASE_URL;
test("crafted share links get a controlled answer from /u and /u/og, never a 500 or a hang", { skip: !BASE }, async () => {
  for (const key of [...HOSTILE, "live", "boredom"]) {
    const c = wire({ s: key });
    const og = await fetch(`${BASE}/u/og?c=${c}`, { signal: AbortSignal.timeout(5000) });
    assert.equal(og.status, 400, `og ${key}`);
    const page = await fetch(`${BASE}/u?c=${c}`, { signal: AbortSignal.timeout(5000) });
    assert.equal(page.status, 200, `page ${key}`);
    assert.match(await page.text(), /This card link doesn/);
  }
  const good = await fetch(`${BASE}/u/og?c=${wire()}&d=2026-11-04`, { signal: AbortSignal.timeout(10000) });
  assert.equal(good.status, 200);
  assert.equal(good.headers.get("content-type"), "image/png");
});

test("the prompt's own no-history reply is recognized, and its template parses", () => {
  assert.ok(IMPORT_PROMPT.includes(NO_HISTORY_REPLY));
  const r = parseImport("```json\n" + NO_HISTORY_REPLY + "\n```");
  assert.equal(r.ok, false);
  if (r.ok) return;
  assert.match(r.error, /can't see your past chats/);
  const template = parseImport(IMPORT_PROMPT.slice(IMPORT_PROMPT.lastIndexOf('{"deployership"')));
  assert.equal(template.ok, true);
});
