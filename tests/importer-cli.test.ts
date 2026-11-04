import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { parseImport } from "../lib/unshipped.ts";

// A made-up home folder with history in each tool's real file layout. Times are noon UTC, so any time zone within 11 hours reads the same day.
const home = mkdtempSync(join(tmpdir(), "deployership-cli-"));
const put = (path: string, rows: unknown[]) => {
  mkdirSync(join(home, path, ".."), { recursive: true });
  writeFileSync(join(home, path), rows.map((r) => JSON.stringify(r)).join("\n") + "\n");
};
const user = (content: unknown, over: Record<string, unknown> = {}) => ({
  type: "user",
  sessionId: "s1",
  cwd: join(home, "recipes"),
  entrypoint: "cli",
  timestamp: "2026-03-14T12:00:00Z",
  message: { role: "user", content },
  ...over,
});
put(".claude/projects/-home-recipes/s1.jsonl", [
  user("Build me a recipe scaler web app in Next.js, paste a recipe and pick servings"),
  { type: "assistant", sessionId: "s1", message: { role: "assistant", content: [{ type: "text", text: "Sure." }] } },
  user([{ type: "tool_result", content: "ok" }]),
  user([{ type: "text", text: "<system-reminder>internal</system-reminder>" }]),
  user("Deploy it to vercel please, the recipe scaler is ready for people"),
  { type: "custom-title", customTitle: "Recipe scaler", sessionId: "s1" },
]);
put(".claude/projects/-home-recipes/s2.jsonl", [user("Summarize the recipe scaler logs from last night please", { sessionId: "s2", entrypoint: "sdk-ts" })]);
put(".claude/projects/-home-recipes/s3.jsonl", [user("Build me a recipe scaler web app in Next.js, paste a recipe and pick servings", { sessionId: "s3" })]);
put(".codex/sessions/2026/04/01/rollout-2026-04-01-cx1.jsonl", [
  { timestamp: "2026-04-01T12:00:00Z", type: "session_meta", payload: { id: "cx1", cwd: join(home, "timer") } },
  { timestamp: "2026-04-01T12:00:01Z", type: "response_item", payload: { type: "message", role: "user", content: [{ type: "input_text", text: "<environment_context>cwd</environment_context>" }] } },
  { timestamp: "2026-04-01T12:00:02Z", type: "response_item", payload: { type: "message", role: "user", content: [{ type: "input_text", text: "Make a pomodoro menu bar timer for macOS in SwiftUI" }] } },
]);
put(".codex/session_index.jsonl", [{ id: "cx1", thread_name: "Pomodoro menu bar timer", updated_at: "2026-04-01T12:00:00Z" }]);
put(".cursor/projects/home-recipes/agent-transcripts/t1.jsonl", [
  { role: "user", message: { content: [{ type: "text", text: "<timestamp>Monday, Jun 1, 2026</timestamp> add a shopping list export to the recipe scaler" }] } },
]);
mkdirSync(join(home, "Library/Application Support/Cursor/User/globalStorage"), { recursive: true });
const db = new DatabaseSync(join(home, "Library/Application Support/Cursor/User/globalStorage/state.vscdb"));
db.exec("create table cursorDiskKV (key text unique on conflict replace, value blob)");
const kv = db.prepare("insert into cursorDiskKV values (?, ?)");
kv.run("composerData:cu1", JSON.stringify({ composerId: "cu1", name: "Landing page copy", createdAt: Date.parse("2026-05-05T12:00:00Z") }));
kv.run("bubbleId:cu1:b1", JSON.stringify({ type: 1, text: "Write landing page copy for the recipe scaler", createdAt: "2026-05-05T12:00:00Z" }));
kv.run("bubbleId:cu1:b2", JSON.stringify({ type: 2, text: "Here is a draft.", createdAt: "2026-05-05T12:01:00Z" }));
db.close();

const cli = (args: string[]) =>
  spawnSync(process.execPath, [new URL("../cli/deployership.mjs", import.meta.url).pathname, ...args], {
    env: { ...process.env, HOME: home, PATH: "/usr/bin:/bin" },
    input: "",
    encoding: "utf8",
  });
const grouper = `"${process.execPath}" "${new URL("./fixtures/exports/fake-grouper.mjs", import.meta.url).pathname}"`;

test("npx deployership reads each tool's history, groups through the given command, and prints JSON /unshipped accepts", () => {
  const r = cli(["--yes", "--grouper", grouper]);
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stderr, /Read 4 chats: Claude Code 1, Codex 1, Cursor 2\./); // scripted (sdk) and repeated prompts are left out
  assert.match(r.stderr, /Left out "Ghost": chat c99 is not in your chat list/);
  const p = parseImport(r.stdout, new Date("2026-11-01T00:00:00Z"));
  assert.equal(p.ok, true);
  if (!p.ok) return;
  assert.equal(p.assistant, "npx deployership");
  const recipe = p.ideas.find((i) => i.title === "Recipe scaler");
  // Dated from the earliest chat, though the grouper cited the latest one.
  assert.deepEqual(recipe && [recipe.firstMentioned, recipe.sourceChat, recipe.chats, recipe.stage], ["2026-03-14", "Recipe scaler", 3, "building"]);
  assert.equal(p.ideas.find((i) => i.title === "Pomodoro menu bar timer")?.sourceChat, "Pomodoro menu bar timer");
});

test("--digest prints the prompt and chat list without running anything", () => {
  const r = cli(["--digest"]);
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /^Help me make Unshipped cards/);
  assert.match(r.stdout, /c1 \| 2026-03-14 \| Claude Code ~\/recipes \| Recipe scaler \| Build me a recipe scaler/);
  assert.match(r.stdout, /later: Deploy it to vercel/);
});

test("--check verifies a reply saved from any assistant, with no command run", () => {
  const replyFile = join(home, "reply.txt");
  const grouped = spawnSync(process.execPath, [new URL("./fixtures/exports/fake-grouper.mjs", import.meta.url).pathname], { input: cli(["--digest"]).stdout, encoding: "utf8" });
  writeFileSync(replyFile, grouped.stdout);
  const r = cli(["--check", replyFile]);
  assert.equal(r.status, 0, r.stderr);
  assert.equal(JSON.parse(r.stdout).ideas.length, 2);
});

test("without --yes and no terminal to ask in, nothing is sent", () => {
  const r = cli(["--grouper", grouper]);
  assert.equal(r.status, 1);
  assert.match(r.stderr, /Run again with --yes/);
  assert.equal(r.stdout, "");
});

test("the CLI package's bin points at the script", () => {
  const pkg = JSON.parse(readFileSync(new URL("../cli/package.json", import.meta.url), "utf8"));
  assert.equal(pkg.bin.deployership, "deployership.mjs");
  assert.ok(readFileSync(new URL("../cli/deployership.mjs", import.meta.url), "utf8").startsWith("#!/usr/bin/env node"));
});

test.after(() => rmSync(home, { recursive: true, force: true }));
