import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { checkReply, digest, historyPrompt, makeChats } from "../cli/core.mjs";
import { readExport, unzipText } from "../lib/importers/export.ts";
import { parseImport } from "../lib/unshipped.ts";

const chats = makeChats([
  { date: "2026-03-20", title: "Recipe app pricing", messages: ["what should a recipe scaling app charge per month?"] },
  { date: "2026-03-14", title: "Scaling recipes by servings", messages: ["how do I scale a recipe for 12 people", "ok I pushed the repo to github"] },
  { date: "2026-05-02", title: "", messages: ["Plan a | trip to Kyoto in spring with my family"] },
  { date: "2026-06-01", title: "Nothing said", messages: [] },
]);

const reply = (ideas: unknown[]) => "```json\n" + JSON.stringify({ deployership: "history/v1", ideas }) + "\n```";
const recipe = { title: "Recipe scaler", chats: ["c2", "c1"], source_chat: "Scaling recipes by servings", first_mentioned: "2026-03-14", stage: "repo", has_code: true, cause_of_death: "scope_grew" };

test("chats are sorted by date, numbered, and empty ones are left out", () => {
  assert.deepEqual(chats.map((c) => [c.id, c.date]), [["c1", "2026-03-14"], ["c2", "2026-03-20"], ["c3", "2026-05-02"]]);
  // No title: the first message stands in. The digest separator never appears inside a field.
  assert.equal(chats[2].title, "Plan a / trip to Kyoto in spring with my family");
  const lines = digest(chats).split("\n");
  assert.equal(lines.length, 4);
  assert.equal(lines[1].split(" | ").length, 4 + 1); // id, date, title, first, later
  assert.match(lines[1], /later: ok I pushed the repo to github/);
  assert.ok(historyPrompt(chats).endsWith(digest(chats)));
});

test("a checked idea takes its date, source chat and chat count from the export, and parseImport accepts it", () => {
  const r = checkReply(reply([recipe]), chats);
  assert.equal(r.ok, true);
  if (!r.ok) return;
  assert.deepEqual(r.json.ideas[0], {
    title: "Recipe scaler",
    first_mentioned: "2026-03-14",
    source_chat: "Scaling recipes by servings",
    chats: 2,
    stage: "repo",
    has_code: true,
  });
  const p = parseImport(JSON.stringify(r.json), new Date("2026-11-01T00:00:00Z"));
  assert.equal(p.ok, true);
  if (!p.ok) return;
  assert.equal(p.ideas.length, 1);
  assert.equal(p.ideas[0].chats, 2);
});

test("ideas that cite chats the export doesn't have, or the wrong title or date, are dropped with the reason", () => {
  const r = checkReply(
    reply([
      { ...recipe, title: "Ghost idea", chats: ["c99"] },
      { ...recipe, title: "Wrong title", source_chat: "Recipes forever" },
      { ...recipe, title: "Wrong date", first_mentioned: "2026-03-15" },
      { ...recipe, title: "No chats", chats: [] },
      { ...recipe, title: "Later chat cited", source_chat: "recipe  app pricing", first_mentioned: "2026-03-20" },
    ]),
    chats,
  );
  assert.equal(r.ok, true);
  if (!r.ok) return;
  assert.deepEqual(r.dropped, [
    { title: "Ghost idea", reason: "chat c99 is not in your chat list" },
    { title: "Wrong title", reason: '"Recipes forever" on 2026-03-14 is not one of the chats it lists' },
    { title: "Wrong date", reason: '"Scaling recipes by servings" on 2026-03-15 is not one of the chats it lists' },
    { title: "No chats", reason: "no chat ids" },
  ]);
  // Citing a later chat of the same idea is fine; the earliest listed chat still sets the date.
  assert.equal(r.json.ideas.length, 1);
  assert.equal(r.json.ideas[0].first_mentioned, "2026-03-14");
});

test("a quick-prompt reply or broken JSON gets a clear message", () => {
  const quick = checkReply('{"deployership":"unshipped/v1","history_access":true,"ideas":[]}', chats);
  assert.equal(quick.ok, false);
  if (!quick.ok) assert.match(quick.error, /quick prompt/);
  const broken = checkReply('{"deployership":"history/v1","ideas":[{"title":}]}', chats);
  assert.equal(broken.ok, false);
  const none = checkReply("Sorry, I can't read files.", chats);
  assert.equal(none.ok, false);
  if (!none.ok) assert.match(none.error, /No JSON/);
});

test("the history prompt asks for in-progress projects with stages the validator accepts, and no cause of death", () => {
  const p = historyPrompt(chats);
  for (const st of ["planning", "started", "building", "built"]) assert.ok(p.includes(`${st} (`), st);
  assert.ok(!p.includes("cause_of_death"));
  assert.ok(/not shipped yet/.test(p));
  // Its template is a valid reply shape.
  const template = p.slice(p.indexOf('{"deployership"'), p.indexOf("\n", p.indexOf('{"deployership"')));
  assert.equal(JSON.parse(template).deployership, "history/v1");
});

// Exports built by hand in the real formats (tests/fixtures/exports/). The ChatGPT zip was made with `zip -fz` (ZIP64 records,
// two stored entries); the Claude zip with `ditto -c -k` (data descriptors). Dates are noon UTC, so any time zone within 11 hours reads the same day.
const fixture = (name: string) => new URL(`./fixtures/exports/${name}`, import.meta.url);
const file = (name: string) => new File([readFileSync(fixture(name))], name);

test("unzips the export's conversations.json byte for byte, through ZIP64 records and data descriptors", async () => {
  const [gpt] = await unzipText(file("chatgpt-export.zip"), (n) => n === "conversations.json");
  assert.equal(gpt.text, readFileSync(fixture("chatgpt/conversations.json"), "utf8"));
  const stored = await unzipText(file("chatgpt-export.zip"), (n) => n === "message_feedback.json");
  assert.equal(stored[0].text, "[]");
  const [cl] = await unzipText(file("claude-export.zip"), (n) => n === "conversations.json");
  assert.equal(cl.text, readFileSync(fixture("claude/conversations.json"), "utf8"));
});

test("a ChatGPT export becomes a dated chat list: hidden messages skipped, image-only chats left out", async () => {
  const { source, chats } = await readExport(file("chatgpt-export.zip"));
  assert.equal(source, "ChatGPT");
  assert.deepEqual(chats.map((c) => [c.id, c.date, c.title]), [
    ["c1", "2026-03-14", "Scaling recipes by servings"],
    ["c2", "2026-03-20", "Recipe app pricing"],
    ["c3", "2026-05-02", "Kyoto spring trip"],
  ]);
  assert.match(chats[0].first, /^How do I scale a recipe/); // not the custom instructions
  assert.match(chats[0].later, /pushed the first version to a github repo/);
  assert.equal(chats[2].first, "Plan a trip to Kyoto in spring for four people");
  // The same file unzipped by hand reads the same.
  const plain = await readExport(file("chatgpt/conversations.json"));
  assert.deepEqual(plain.chats, chats);
});

test("a Claude export becomes a dated chat list: untitled chats take their first message, empty chats are left out", async () => {
  const { source, chats } = await readExport(file("claude-export.zip"));
  assert.equal(source, "Claude");
  assert.deepEqual(chats.map((c) => [c.date, c.title]), [
    ["2026-07-11", "Menu bar timer for focus sessions"],
    ["2026-08-03", "Names for a focus timer app?"],
  ]);
  assert.equal(chats[0].later, "Deployed the landing page on vercel today");
});

test("files that are not an export say what to drop instead", async () => {
  await assert.rejects(readExport(new File(["hello"], "notes.txt")), /isn't a zip/);
  await assert.rejects(readExport(file("chatgpt/user.json")), /doesn't look like a ChatGPT or Claude export/);
});
