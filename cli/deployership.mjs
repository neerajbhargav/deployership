#!/usr/bin/env node
// npx deployership: finds the app ideas in your Claude Code, Codex and Cursor history, on this machine.
// A Node port of ~/ideas-board/scan/extract.py. History files are only read. The chat list goes to your own
// `claude -p` or `codex exec` (you confirm first); its reply is checked against your history before anything is printed.
import { spawn, spawnSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { createHash } from "node:crypto";
import { homedir } from "node:os";
import { join } from "node:path";
import { createInterface } from "node:readline/promises";
import { checkReply, historyPrompt, makeChats } from "./core.mjs";

const H = homedir();
const SITE = process.env.DEPLOYERSHIP_URL ?? "https://deployership.com";
const say = (s = "") => process.stderr.write(`${s}\n`);

const pad = (n) => String(n).padStart(2, "0");
function day(ts) {
  if (ts === undefined || ts === null || ts === "") return "";
  const n = typeof ts === "number" || /^\d+(\.\d+)?$/.test(String(ts)) ? Number(ts) : Date.parse(String(ts));
  const d = new Date(n > 1e11 ? n : n * 1000);
  return Number.isNaN(d.getTime()) ? "" : `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}
const TS = /<timestamp>\w+, (\w{3}) (\d{1,2}), (\d{4})/;
const dayFromText = (t) => {
  const m = TS.exec(t ?? "");
  return m ? day(Date.parse(`${m[1]} ${m[2]}, ${m[3]} 12:00`)) : "";
};

const NOISE = /^(<environment_context>|<user_instructions>|# AGENTS\.md|<command-|<local-command|Caveat:|\[Request interrupted|<system-reminder>|This session is being continued|<task-notification>|Base directory for this skill)/i;
const clean = (t) =>
  String(t ?? "")
    .replace(/<timestamp>[\s\S]*?<\/timestamp>/g, "")
    .replace(/<\/?user_query>/g, "")
    .replace(/<system[-_]reminder>[\s\S]*?<\/system[-_]reminder>/g, "")
    .replace(/<system_message>[\s\S]*?<\/system_message>/g, "")
    .trim();
const contentText = (c) =>
  typeof c === "string" ? c : Array.isArray(c) ? c.filter((b) => b && (b.type === "text" || b.type === "input_text")).map((b) => b.text ?? "").join("\n") : "";

// One prompt counts once across all history, like extract.py: repeated or scripted prompts don't inflate the chat count.
const seen = new Set();
function keep(text) {
  const t = clean(text);
  if (t.length < 20 || NOISE.test(t) || t.startsWith("/")) return null;
  const k = createHash("md5").update(t.slice(0, 400)).digest("hex");
  if (seen.has(k)) return null;
  seen.add(k);
  return t;
}

const files = (dir, test) => {
  try {
    return readdirSync(dir, { recursive: true }).map(String).filter(test).map((f) => join(dir, f));
  } catch {
    return [];
  }
};
const lines = (f) => {
  const out = [];
  for (const line of readFileSync(f, "utf8").split("\n")) {
    try {
      out.push(JSON.parse(line));
    } catch {}
  }
  return out;
};
const where = (source, cwd) => `${source}${cwd ? ` ${String(cwd).replace(H, "~")}` : ""}`;

function claudeCode() {
  const root = join(H, ".claude", "projects");
  // Titles the Claude desktop app gave its code sessions, by CLI session id.
  const desktop = new Map();
  for (const f of files(join(H, "Library", "Application Support", "Claude", "claude-code-sessions"), (f) => f.endsWith(".json"))) {
    try {
      const d = JSON.parse(readFileSync(f, "utf8"));
      if (d.cliSessionId && d.title && !/^\d\d\/\d\d$/.test(d.title)) desktop.set(d.cliSessionId, d.title);
    } catch {}
  }
  const sessions = [];
  let dirs = [];
  try {
    dirs = readdirSync(root);
  } catch {}
  for (const dir of dirs)
    for (const f of files(join(root, dir), (f) => f.endsWith(".jsonl") && !f.includes("/"))) {
      let title = null, ai = null, cwd = "", date = "", id = "", scripted = false;
      const messages = [];
      for (const d of lines(f)) {
        id ||= d.sessionId ?? "";
        if (d.type === "custom-title") title = d.customTitle;
        if (d.type === "ai-title") ai = d.aiTitle;
        if (d.type !== "user" || d.isMeta || d.isSidechain || d.message?.role !== "user") continue;
        if (!messages.length && !date && String(d.entrypoint ?? "").startsWith("sdk")) scripted = true; // Agent SDK runs are scripts, not the user
        const t = keep(contentText(d.message.content));
        if (!t) continue;
        cwd ||= d.cwd ?? "";
        date ||= day(d.timestamp) || dayFromText(t);
        messages.push(t);
      }
      if (scripted || !messages.length) continue;
      const scratch = /scratch[-/]workspaces/.test(cwd);
      sessions.push({ date, title: title ?? desktop.get(id) ?? ai, where: scratch ? "Claude desktop scratch" : where("Claude Code", cwd), messages });
    }
  return sessions;
}

function codex() {
  const titles = new Map();
  try {
    for (const d of lines(join(H, ".codex", "session_index.jsonl"))) if (d.id && d.thread_name) titles.set(d.id, d.thread_name);
  } catch {}
  const sessions = [];
  for (const f of [...files(join(H, ".codex", "sessions"), (f) => f.endsWith(".jsonl")), ...files(join(H, ".codex", "archived_sessions"), (f) => f.endsWith(".jsonl"))]) {
    let id = "", cwd = "", date = "";
    const messages = [];
    for (const d of lines(f)) {
      const p = d.payload ?? {};
      if (d.type === "session_meta") [id, cwd] = [p.id ?? "", p.cwd ?? ""];
      if (d.type !== "response_item" || p.type !== "message" || p.role !== "user") continue;
      const t = keep(contentText(p.content));
      if (!t) continue;
      date ||= day(d.timestamp);
      messages.push(t);
    }
    if (messages.length) sessions.push({ date, title: titles.get(id), where: where("Codex", cwd), messages });
  }
  return sessions;
}

async function cursor() {
  const sessions = [];
  for (const f of files(join(H, ".cursor", "projects"), (f) => /agent-transcripts\/.*\.jsonl$/.test(f))) {
    const project = (f.split("/.cursor/projects/")[1]?.split("/")[0] ?? "").replace(H.slice(1).replace(/\//g, "-"), "~").replace(/-/g, "/");
    let date = "";
    const messages = [];
    for (const d of lines(f)) {
      if (d.role !== "user") continue;
      const raw = contentText(d.message?.content);
      date ||= dayFromText(raw);
      const t = keep(raw);
      if (t) messages.push(t);
    }
    if (messages.length) sessions.push({ date: date || day(statSync(f).mtimeMs), where: where("Cursor", project), messages });
  }
  const db = [join(H, "Library", "Application Support", "Cursor", "User", "globalStorage", "state.vscdb"), join(H, ".config", "Cursor", "User", "globalStorage", "state.vscdb")].find(existsSync);
  if (!db) return sessions;
  let DatabaseSync;
  try {
    ({ DatabaseSync } = await import("node:sqlite"));
  } catch {
    say("Skipped Cursor chats: this Node has no node:sqlite (needs Node 22.13 or newer).");
    return sessions;
  }
  try {
    const c = new DatabaseSync(db, { readOnly: true });
    const chats = new Map();
    for (const { key, value } of c.prepare("select key, value from cursorDiskKV where key like 'composerData:%'").all()) {
      try {
        const d = JSON.parse(value);
        chats.set(key.split(":")[1], { date: day(d.createdAt), title: d.name, where: "Cursor", messages: [] });
      } catch {}
    }
    for (const { key, value } of c.prepare("select key, value from cursorDiskKV where key like 'bubbleId:%'").all()) {
      try {
        const d = JSON.parse(value);
        const chat = chats.get(key.split(":")[1]);
        const t = d.type === 1 && chat && keep(d.text);
        if (t) {
          chat.date ||= day(d.createdAt);
          chat.messages.push(t);
        }
      } catch {}
    }
    c.close();
    sessions.push(...[...chats.values()].filter((s) => s.messages.length));
  } catch (e) {
    say(`Skipped Cursor chats: ${e.message}`);
  }
  return sessions;
}

function grouperCommand(given) {
  if (given) return given;
  const has = (bin) => spawnSync("sh", ["-c", `command -v ${bin}`]).status === 0;
  if (has("claude")) return 'claude -p --tools "" --no-session-persistence';
  if (has("codex")) return "codex exec --skip-git-repo-check --ephemeral -s read-only -";
  return null;
}

function run(cmd, input) {
  return new Promise((resolve, reject) => {
    const p = spawn(cmd, { shell: true, stdio: ["pipe", "pipe", "inherit"] });
    let out = "";
    p.stdout.on("data", (b) => (out += b));
    p.on("error", reject);
    p.on("close", (code) => (code === 0 ? resolve(out) : reject(new Error(`${cmd} exited with code ${code}`))));
    p.stdin.end(input);
  });
}

async function main(argv) {
  const flag = (name) => argv.includes(name);
  const value = (name) => (argv.includes(name) ? argv[argv.indexOf(name) + 1] : undefined);
  if (flag("--help") || flag("-h")) {
    say(`npx deployership [--digest | --check FILE] [--grouper "<command>"] [--yes]

Reads your Claude Code, Codex and Cursor history on this machine, has your own AI group the chats into ideas,
checks every idea against your history, and prints the JSON for the Unshipped card on ${SITE}/unshipped.

  --digest        Print the prompt and chat list only. Give it to any assistant yourself.
  --check FILE    Check a reply you saved from that assistant, instead of running one.
  --grouper CMD   The command that reads the prompt on stdin and prints the reply (default: claude -p, else codex exec).
  --yes           Don't ask before sending the chat list to that command.`);
    return 0;
  }

  const sessions = [...claudeCode(), ...codex(), ...(await cursor())];
  const chats = makeChats(sessions);
  const count = (s) => chats.filter((c) => c.where?.startsWith(s)).length;
  say(`Read ${chats.length} chats: Claude Code ${count("Claude")}, Codex ${count("Codex")}, Cursor ${count("Cursor")}.`);
  if (!chats.length) {
    say("No history found in ~/.claude, ~/.codex or ~/.cursor.");
    return 1;
  }
  const prompt = historyPrompt(chats);
  if (flag("--digest")) {
    process.stdout.write(`${prompt}\n`);
    say(`\nGive that to any assistant, then run its reply through: npx deployership --check reply.txt`);
    return 0;
  }

  const checkFile = value("--check");
  let reply;
  if (checkFile) reply = readFileSync(checkFile, "utf8");
  else {
    const cmd = grouperCommand(value("--grouper"));
    if (!cmd) {
      say("Neither claude nor codex is on your PATH. Run with --digest and give the chat list to any assistant.");
      return 1;
    }
    const kb = Math.ceil(Buffer.byteLength(prompt) / 1024);
    if (!flag("--yes")) {
      if (!process.stdin.isTTY) {
        say(`This sends ${chats.length} chat titles and first messages (${kb} KB) to \`${cmd}\`. Run again with --yes to allow it.`);
        return 1;
      }
      const rl = createInterface({ input: process.stdin, output: process.stderr });
      const ok = /^y(es)?$/i.test((await rl.question(`Send ${chats.length} chat titles and first messages (${kb} KB) to \`${cmd}\`? [y/N] `)).trim());
      rl.close();
      if (!ok) return 1;
    }
    say(`Asking \`${cmd}\` to group ${chats.length} chats. This can take a few minutes.`);
    reply = await run(cmd, prompt);
  }

  const r = checkReply(reply, chats, "npx deployership");
  if (!r.ok) {
    say(r.error);
    return 1;
  }
  for (const d of r.dropped) say(`Left out "${d.title}": ${d.reason}`);
  say(`${r.json.ideas.length} ideas checked against your history${r.dropped.length ? `, ${r.dropped.length} left out` : ""}.`);
  process.stdout.write(`${JSON.stringify(r.json, null, 2)}\n`);
  say(`\nPaste that JSON into step 2 on ${SITE}/unshipped. On a Mac: npx deployership | pbcopy`);
  return 0;
}

process.exitCode = await main(process.argv.slice(2)).catch((e) => {
  say(e.message);
  return 1;
});
