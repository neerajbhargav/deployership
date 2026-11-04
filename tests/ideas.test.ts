import { test } from "node:test";
import assert from "node:assert/strict";
import { buildBrief, ideaCard, importIdeas, ownerPreview, safeNext, starterPrompt, toWire, type IdeaRow } from "../lib/ideas.ts";

const row = (over: Partial<IdeaRow> = {}): IdeaRow => ({
  id: "3f2a9c1e-0000-4000-8000-000000000000",
  user_id: "u1",
  title: "Recipe scaler",
  one_liner: "Scale any recipe by servings",
  problem: "Halving a bread recipe by hand goes wrong",
  details: null,
  next_step: "Parse one recipe page",
  stage: "repo",
  first_mentioned: "2026-03-14",
  source_chat: "Scaling recipes by servings",
  chats: 4,
  has_code: true,
  cause: "scope_grew",
  repo: "someone/recipe-scaler",
  live_url: null,
  provenance: "self_reported",
  published: true,
  hide_title: false,
  created_at: "2026-10-31T12:00:00Z",
  ...over,
});
const now = new Date("2026-11-01T10:00:00Z");

test("Save to my board keeps only unshipped projects with a date and a chat title, mapped onto board stages", () => {
  const wire = toWire([
    { title: "Recipe scaler", firstMentioned: "2026-03-14", sourceChat: "Scaling recipes", chats: 4, stage: "chat", hasCode: false, cause: "never_left_chat" },
    { title: "Plant timer", firstMentioned: "2026-05-02", sourceChat: "Watering", chats: 1, stage: "live", hasCode: true, cause: null },
  ]);
  const tampered = wire.replace("2026-05-02", "2031-01-01"); // a client can send anything; the server re-checks
  const r = importIdeas(tampered, now);
  assert.equal(r.ok, true);
  if (!r.ok) return;
  assert.deepEqual(
    r.rows.map((i) => [i.title, i.stage, i.source_chat, i.provenance]),
    [["Recipe scaler", "proposed", "Scaling recipes", "self_reported"]],
  );
  assert.equal(r.dropped[0].reason, "date is in the future");
  // A shipped project is turned away: it gets a Deployership card, not an Unshipped one (DECISIONS.md #43).
  const live = importIdeas(wire, now);
  assert.equal(live.ok && live.rows.length, 1);
  assert.match((live.ok && live.dropped[0].reason) || "", /Deployership card/);
});

test("a hidden title never reaches the public card, and the chat title never does", () => {
  const card = ideaCard(ownerPreview(row({ hide_title: true }), 3, null), now);
  const text = JSON.stringify(card);
  assert.equal(text.includes("Recipe scaler"), false);
  assert.equal(text.includes("Scaling recipes by servings"), false);
  assert.equal(card.name, "Unshipped project");
});

test("the Unshipped card leads with days in progress, counts interest, says who reported the rest, and has no tier or dollar figure", () => {
  const one = ideaCard(ownerPreview(row(), 1, null), now);
  assert.equal(one.figure.amount, "233"); // 2026-03-14 to 2026-11-01, first day included
  assert.equal(one.figure.label, "Days in progress");
  assert.equal(one.figure.currency, false);
  assert.equal(one.provenance, "Self-reported");
  assert.equal(one.stamp, "Not yet shipped");
  assert.equal(ideaCard(ownerPreview(row({ provenance: "imported_history" }), 0, null), now).provenance, "Imported from history");
  assert.deepEqual(one.stats, [
    { label: "Stage", value: "Repo" },
    { label: "Interested", value: "1" },
  ]);
  assert.equal(one.receipts.find((r) => r.what === "Interest")!.field, "signed-in accounts, one each; interest, not demand");
  assert.equal(one.receipts.find((r) => r.what === "Code")!.url, "https://github.com/someone/recipe-scaler");
});

test("the resurrect brief is built from the idea's own fields, and the prompt guards against what stopped it", () => {
  const idea = row();
  const brief = buildBrief(idea, [{ problem: "I bake for twelve", workaround: "A spreadsheet" }]);
  for (const s of ["Recipe scaler", "Halving a bread recipe by hand goes wrong", "Parse one recipe page", "github.com/someone/recipe-scaler", "Scope kept growing", "A spreadsheet"])
    assert.ok(brief.includes(s), s);
  const prompt = starterPrompt(idea, "claude-code");
  assert.ok(prompt.includes(buildBrief(idea)), "the prompt carries the whole brief");
  assert.match(prompt, /one feature/i);
  assert.match(starterPrompt(row({ cause: "payments_or_login_wall" }), "lovable"), /without sign-in or payments/i);
});

test("sign-in only sends people back to a page on this site", () => {
  const origin = "http://localhost:3112";
  assert.equal(safeNext("/i/abc", origin), "/i/abc");
  assert.equal(safeNext("http://localhost:3112/i/abc", origin), "/i/abc");
  for (const bad of ["https://evil.example/x", "//evil.example", "/\\evil.example", "javascript:alert(1)", "", null])
    assert.equal(safeNext(bad, origin), "/ideas", String(bad));
});
