import { test } from "node:test";
import assert from "node:assert/strict";
import { decodeShare, encodeShare, IMPORT_PROMPT, NO_HISTORY_REPLY, parseImport, summarize, type Idea, type Stage } from "../lib/unshipped.ts";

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

test("stage synonyms are read, unknown stages and causes are named", () => {
  const r = parseImport(
    wrap([
      idea({ title: "Shipped one", stage: "Deployed", cause_of_death: null }),
      idea({ title: "Odd stage", stage: "dreaming" }),
      idea({ title: "Odd cause", stage: "chat", cause_of_death: "boredom" }),
      idea({ title: "No count", chats: undefined }),
    ]),
  );
  assert.equal(r.ok, true);
  if (!r.ok) return;
  assert.equal(r.ideas.find((i) => i.title === "Shipped one")?.stage, "live");
  assert.match(r.dropped.find((d) => d.title === "Odd cause")?.reason ?? "", /cause_of_death "boredom"/);
  assert.equal(r.ideas.find((i) => i.title === "No count")?.chats, 1);
  assert.match(r.dropped.find((d) => d.title === "Odd stage")?.reason ?? "", /stage "dreaming"/);
});

test("the same idea listed twice is kept once", () => {
  const r = parseImport(wrap([idea(), idea({ title: "recipe Scaler " })]));
  assert.equal(r.ok, true);
  if (!r.ok) return;
  assert.equal(r.ideas.length, 1);
});

const many = (counts: Partial<Record<Stage, number>>, extra: Partial<Idea> = {}): Idea[] =>
  Object.entries(counts).flatMap(([stage, n]) =>
    Array.from({ length: n }, (_, k) => ({
      title: `${stage} ${k}`,
      firstMentioned: "2026-01-01",
      sourceChat: `Chat ${stage} ${k}`,
      chats: 1,
      stage: stage as Stage,
      hasCode: stage !== "chat",
      cause: null,
      ...extra,
    })),
  );

test("Neeraj's real counts: 34 ideas, 24 got code, 5 live, a Repo Collector", () => {
  const s = summarize(many({ chat: 10, repo: 9, built: 8, building: 2, live: 5 }));
  assert.equal(s.ideas, 34);
  assert.equal(s.gotCode, 24);
  assert.equal(s.live, 5);
  assert.deepEqual(s.pipeline, { chat: 10, repo: 9, built: 8, building: 2, live: 5 });
  assert.equal(s.builder, "repo_collector");
});

test("the one you keep coming back to is the idea in the most chats, and needs at least 2", () => {
  const ideas = many({ chat: 3 });
  assert.equal(summarize(ideas).comeback, null);
  ideas[1] = { ...ideas[1], title: "Pocket CRM", chats: 9, firstMentioned: "2026-07-11" };
  ideas[2] = { ...ideas[2], title: "Plant timer", chats: 9, firstMentioned: "2026-08-02" };
  assert.deepEqual(summarize(ideas).comeback, { title: "Pocket CRM", chats: 9, since: "2026-07-11", sourceChat: "Chat chat 1" });
});

test("top cause of death counts only ideas that stopped", () => {
  const ideas = [
    ...many({ chat: 2 }, { cause: "already_built" }),
    ...many({ repo: 3 }, { cause: "newer_idea" }),
    ...many({ live: 4 }),
  ];
  assert.deepEqual(summarize(ideas).topCause, { cause: "newer_idea", count: 3, of: 5 });
  assert.equal(summarize(many({ live: 2 })).topCause, null);
});

test("builder types follow the fixed rules", () => {
  assert.equal(summarize(many({ chat: 2, live: 1 })).builder, "lurker");
  assert.equal(summarize(many({ chat: 4, repo: 2, live: 4 })).builder, "finisher");
  assert.equal(summarize(many({ chat: 9, repo: 1 })).builder, "architect");
  assert.equal(summarize([...many({ chat: 5 }, { cause: "newer_idea" }), ...many({ repo: 3, live: 1 })]).builder, "pivoter");
  assert.equal(summarize([...many({ chat: 5 }, { cause: "scope_grew" }), ...many({ repo: 3, live: 1 })]).builder, "serial_starter");
});

test("a share link carries the summary, and hidden titles stay out of it", () => {
  const ideas = many({ chat: 10, repo: 9, built: 8, building: 2, live: 5 }, { cause: "already_built" });
  ideas[0] = { ...ideas[0], title: "Pocket CRM 日本", chats: 9, firstMentioned: "2026-07-11" };
  const s = summarize(ideas);
  assert.deepEqual(decodeShare(encodeShare(s, false)), { ...s, comeback: { ...s.comeback!, sourceChat: null } });
  const hidden = encodeShare(s, true);
  assert.equal(decodeShare(hidden)?.comeback?.title, null);
  assert.equal(decodeShare(hidden)?.comeback?.chats, 9);
  assert.ok(!Buffer.from(hidden, "base64url").toString().includes("Pocket"));
});

test("a tampered share link is refused", () => {
  const enc = (o: unknown) => Buffer.from(JSON.stringify(o)).toString("base64url");
  assert.equal(decodeShare("not base64 at all!"), null);
  assert.equal(decodeShare(enc({ p: [1, 2, 3, 4, -5] })), null);
  assert.equal(decodeShare(enc({ p: [0, 0, 0, 0, 0] })), null);
  assert.equal(decodeShare(enc({ p: [5, 0, 0, 0, 1], d: ["never_left_chat", 9, 5] })), null);
  assert.equal(decodeShare(enc({ p: [5, 0, 0, 0, 1], d: ["boredom", 1, 5] })), null);
  assert.equal(decodeShare(enc({ p: [5, 0, 0, 0, 1], g: 1, c: ["x", 1, "2026-01-01"] })), null);
  assert.equal(decodeShare(enc({ p: [5, 0, 0, 0, 1], g: 7 })), null);
  assert.equal(decodeShare(enc({ p: [5, 0, 0, 0, 1] })), null);
});

const enc = (o: unknown) => Buffer.from(JSON.stringify(o)).toString("base64url");
const HOSTILE = ["__proto__", "constructor", "toString", "hasOwnProperty"];

test("inherited object keys are never read as causes, stages or aliases", () => {
  for (const key of HOSTILE) {
    assert.equal(decodeShare(enc({ p: [1, 1, 1, 0, 0], g: 2, d: [key, 1, 3] })), null, `share cause ${key}`);
    const r = parseImport(wrap([idea({ title: "Stage", stage: key }), idea({ title: "Cause", stage: "chat", cause_of_death: key })]));
    assert.equal(r.ok, true);
    if (!r.ok) continue;
    assert.deepEqual(r.ideas, [], `import ${key}`);
    assert.equal(r.dropped.length, 2);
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

test("got code counts only ideas with code evidence, whatever their stage", () => {
  const r = parseImport(
    wrap([
      idea({ title: "Building, no code yet", stage: "building", has_code: false, cause_of_death: null }),
      idea({ title: "Building with a repo", stage: "building", has_code: true, cause_of_death: null }),
      idea({ title: "Unsaid", stage: "chat", has_code: undefined }),
    ]),
  );
  assert.equal(r.ok, true);
  if (!r.ok) return;
  assert.equal(summarize(r.ideas).gotCode, 1);
  assert.equal(r.ideas.find((i) => i.title === "Unsaid")?.hasCode, false);
});

test("share links survive a round trip with the got-code count", () => {
  const ideas = many({ chat: 3, building: 2 }, { hasCode: false });
  ideas[0] = { ...ideas[0], hasCode: true };
  const s = summarize(ideas);
  assert.equal(s.gotCode, 1);
  assert.equal(decodeShare(encodeShare(s, true))?.gotCode, 1);
});

// Against a running server: BASE_URL=http://localhost:3107 npm test
const BASE = process.env.BASE_URL;
test("crafted share links get a controlled answer from /u and /u/og, never a 500 or a hang", { skip: !BASE }, async () => {
  for (const key of [...HOSTILE, "boredom"]) {
    const c = enc({ p: [1, 1, 1, 0, 0], g: 2, d: [key, 1, 3] });
    const og = await fetch(`${BASE}/u/og?c=${c}`, { signal: AbortSignal.timeout(5000) });
    assert.equal(og.status, 400, `og ${key}`);
    const page = await fetch(`${BASE}/u?c=${c}`, { signal: AbortSignal.timeout(5000) });
    assert.equal(page.status, 200, `page ${key}`);
    assert.match(await page.text(), /This card link doesn/);
  }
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
