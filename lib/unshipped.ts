// Unshipped: projects being worked on that have not shipped yet (DECISIONS.md #42, #43). The prompt the user runs in
// their own AI lists them; this validates what comes back and draws one Unshipped card per project.
// Pure functions only. The pasted reply is parsed in the browser and never uploaded; only a shared card's own fields reach our servers.
import type { CardData } from "@/components/Card";

// Wire names kept from unshipped/v1. "live" is read only so it can be turned away: a shipped project gets a Deployership card.
export const STAGES = ["chat", "repo", "built", "building", "live"] as const;
export type Stage = (typeof STAGES)[number];
/** The stages an Unshipped card can show, in order of progress. */
export const UNSHIPPED_STAGES = ["chat", "repo", "building", "built"] as const satisfies readonly Stage[];

// Kept for saved board rows and the resurrect brief. The import no longer asks for it and the cards never show it (#43).
export const CAUSES = {
  already_built: "Someone already built it",
  newer_idea: "A newer idea showed up",
  payments_or_login_wall: "Hit the payments or login wall",
  scope_grew: "Scope kept growing",
  never_left_chat: "Never left the chat",
} as const;
export type Cause = keyof typeof CAUSES;

// The reply an assistant must give when it cannot read past chats. The prompt quotes it verbatim.
export const NO_HISTORY_REPLY = '{"deployership":"unshipped/v1","history_access":false,"ideas":[]}';

export const IMPORT_PROMPT = `Help me make Unshipped cards on Deployership for the projects I'm working on.

First, check whether you can actually read my past conversations with you (chat history, memory, or a search over past chats). If you cannot, do not guess and do not use this conversation. Reply with exactly this and nothing else:
${NO_HISTORY_REPLY}

If you can, look through my past conversations and list the apps, products or projects I am still working on that have not shipped yet. Leave out projects that are already live (people can use them at a public link or in a store) and projects I stopped working on. For each project give:
- title: a short name, 6 words or fewer
- first_mentioned: the date of the first chat where it came up, as YYYY-MM-DD
- source_chat: the title of that chat, exactly as it appears in my chat list
- chats: how many separate chats it came up in
- stage: planning (talked through, nothing built yet), started (a repo or project folder exists), building (I am actively building it), or built (a working version exists, not public yet)
- has_code: true only if the chats show code exists for it (a repo, a project folder or a working version), otherwise false

Rules:
- Only list a project if you can see the chat it came from. Never invent a date, a chat title or a project. Leave out anything you are unsure about.
- One entry per project. If it came up in several chats, list it once and count the chats.
- Reply with only the JSON, in one code block, in this shape:

{"deployership":"unshipped/v1","history_access":true,"assistant":"ChatGPT, Claude or Gemini","ideas":[{"title":"","first_mentioned":"YYYY-MM-DD","source_chat":"","chats":1,"stage":"building","has_code":true}]}`;

export type Idea = {
  title: string;
  firstMentioned: string; // YYYY-MM-DD
  sourceChat: string;
  chats: number;
  stage: Stage;
  hasCode: boolean; // evidence that code exists; the stage alone never implies it
  cause: Cause | null;
};

export type ImportResult =
  | { ok: true; assistant: string | null; ideas: Idea[]; dropped: { title: string; reason: string }[] }
  | { ok: false; error: string };

// Assistants wrap JSON in prose and code fences. Take the outermost {...}.
function extractJson(text: string): { json: string; offset: number } | null {
  const start = text.indexOf("{");
  const end = text.lastIndexOf("}");
  return start >= 0 && end > start ? { json: text.slice(start, end + 1), offset: start } : null;
}

// Where the JSON breaks and what was expected there. Safari's JSON.parse error carries no position, so find it here.
function locate(s: string): { at: number; expected: string } {
  let i = 0;
  const ws = () => { while (" \t\n\r".includes(s[i] ?? "x")) i++; };
  const fail = (expected: string): never => { throw { at: i, expected }; };
  const str = () => {
    for (i++; s[i] !== '"'; i++) {
      if (i >= s.length || s[i] === "\n") fail('a closing "');
      if (s[i] === "\\") i++;
    }
    i++;
  };
  const value = (): void => {
    ws();
    if (s[i] === "{" || s[i] === "[") {
      const close = s[i] === "{" ? "}" : "]";
      i++;
      ws();
      if (s[i] === close) return void i++;
      for (;;) {
        if (close === "}") {
          ws();
          if (s[i] !== '"') fail('a "quoted" field name');
          str();
          ws();
          if (s[i] !== ":") fail("a colon");
          i++;
        }
        value();
        ws();
        if (s[i] === ",") { i++; continue; }
        if (s[i] === close) return void i++;
        fail(`a comma or ${close}`);
      }
    }
    if (s[i] === '"') return str();
    const m = /^(-?\d+(\.\d+)?([eE][+-]?\d+)?|true|false|null)/.exec(s.slice(i));
    if (!m) fail("a value");
    i += m![0].length;
  };
  try {
    value();
    ws();
    if (i < s.length) fail("the end of the JSON");
  } catch (e) {
    if (e && typeof e === "object" && "at" in e) return e as { at: number; expected: string };
    throw e;
  }
  return { at: s.length, expected: "valid JSON" };
}

function syntaxError(text: string, offset: number, json: string): string {
  const { at, expected } = locate(json);
  const before = text.slice(0, offset + at);
  const line = before.split("\n").length;
  const column = before.length - before.lastIndexOf("\n");
  const found = json[at] === undefined ? "the end" : `"${json[at]}"`;
  const hint = /,\s*$/.test(json.slice(0, at)) && "}]".includes(json[at] ?? "") ? " Remove the comma just before it." : "";
  return `The JSON breaks at line ${line}, column ${column}: expected ${expected}, found ${found}.${hint}`;
}

const STAGE_ALIASES: Record<string, Stage> = {
  planning: "chat", idea: "chat", discussed: "chat", proposed: "chat", exploring: "chat", parked: "chat", archived: "chat",
  started: "repo", prototype: "built", working: "built", in_progress: "building", deployed: "live", shipped: "live", launched: "live",
};
const FIRST_AI_CHAT = "2022-11-30"; // ChatGPT's public launch: no chat history can be older.

type Raw = Record<string, unknown>;

// One idea from the assistant, checked at the trust boundary. Returns the idea or why it was dropped.
function readIdea(raw: Raw, today: string): Idea | string {
  const text = (v: unknown) => (typeof v === "string" ? v.trim() : "");
  const date = text(raw.first_mentioned);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return "no date as YYYY-MM-DD";
  const day = new Date(`${date}T00:00:00Z`);
  if (Number.isNaN(day.getTime()) || day.toISOString().slice(0, 10) !== date) return `${date} is not a real date`;
  if (date > today) return "date is in the future";
  if (date < FIRST_AI_CHAT) return "date is before AI chats existed";
  const sourceChat = text(raw.source_chat).slice(0, 120);
  if (!sourceChat) return "no source chat title";
  const chats = raw.chats ?? 1;
  if (!Number.isInteger(chats) || (chats as number) < 1) return "chats must be a whole number of 1 or more";
  const said = text(raw.stage).toLowerCase().replace(/[\s-]+/g, "_");
  // Object.hasOwn, never `in` or a bare lookup: "constructor" or "__proto__" must not resolve to Object.prototype.
  const stage = (STAGES as readonly string[]).includes(said) ? (said as Stage) : Object.hasOwn(STAGE_ALIASES, said) ? STAGE_ALIASES[said] : undefined;
  if (!stage) return `stage "${text(raw.stage)}" is not one of planning, started, building, built`;
  if (stage === "live") return "already shipped, so it gets a Deployership card instead";
  return {
    title: text(raw.title).slice(0, 80),
    firstMentioned: date,
    sourceChat,
    chats: Math.min(chats as number, 9999),
    stage,
    hasCode: raw.has_code === true,
    cause: null, // not asked for any more (#43); a cause_of_death in an older reply is ignored
  };
}

export function parseImport(text: string, now = new Date()): ImportResult {
  const found = extractJson(text);
  if (!found) return { ok: false, error: "No JSON found. Paste the whole block your assistant returned, from { to }." };
  let data: unknown;
  try {
    data = JSON.parse(found.json);
  } catch {
    return { ok: false, error: syntaxError(text, found.offset, found.json) };
  }
  const d = (data && typeof data === "object" ? data : {}) as Raw;
  if (d.deployership !== "unshipped/v1")
    return { ok: false, error: 'The JSON is missing "deployership": "unshipped/v1". Copy the latest prompt and run it again.' };
  if (d.history_access === false)
    return {
      ok: false,
      error: "Your assistant says it can't see your past chats, so there is nothing to count. Turn on chat history or memory there, or try another assistant.",
    };
  if (d.history_access !== true)
    return { ok: false, error: 'The JSON doesn\'t say whether your assistant could see your past chats ("history_access"). Copy the latest prompt and run it again.' };
  if (!Array.isArray(d.ideas)) return { ok: false, error: 'The JSON has no "ideas" list. Paste the whole block your assistant returned.' };

  const today = now.toISOString().slice(0, 10);
  const ideas: Idea[] = [];
  const dropped: { title: string; reason: string }[] = [];
  const seen = new Set<string>();
  for (const raw of d.ideas as unknown[]) {
    const r = raw && typeof raw === "object" ? (raw as Raw) : {};
    const title = typeof r.title === "string" ? r.title.trim() : "";
    if (!title) {
      dropped.push({ title: "(untitled)", reason: "no title" });
      continue;
    }
    const idea = readIdea(r, today);
    if (typeof idea === "string") {
      dropped.push({ title, reason: idea });
      continue;
    }
    const key = title.toLowerCase().replace(/\s+/g, " ");
    if (seen.has(key)) continue;
    seen.add(key);
    ideas.push(idea);
  }
  return { ok: true, assistant: typeof d.assistant === "string" ? d.assistant.slice(0, 40) : null, ideas, dropped };
}

// ---------- One Unshipped card per project ----------
export const STAGE_LABEL: Record<Stage, string> = { chat: "Planning", repo: "Started", building: "Building", built: "Built, not launched", live: "Live" };

/** What an Unshipped card shows about one project. title is null when hidden. */
export type Project = { title: string | null; firstMentioned: string; chats: number; stage: Stage; hasCode: boolean };
export const toProject = (i: Idea): Project => ({ title: i.title, firstMentioned: i.firstMentioned, chats: i.chats, stage: i.stage, hasCode: i.hasCode });

const DAY = 86_400_000;
/** Whole days from the first chat to `today`, counting the first day. Self-reported start, so the card says so. */
export const daysInProgress = (since: string, today: string) => Math.max(1, Math.floor((Date.parse(`${today}T00:00:00Z`) - Date.parse(`${since}T00:00:00Z`)) / DAY) + 1);

const monthYear = (d: string) => new Date(`${d}T00:00:00Z`).toLocaleDateString("en-US", { month: "short", year: "numeric", timeZone: "UTC" });
const realDay = (d: unknown): d is string => typeof d === "string" && /^\d{4}-\d{2}-\d{2}$/.test(d) && new Date(`${d}T00:00:00Z`).toISOString().slice(0, 10) === d;

// Share link: only this project's card fields travel, never the reply, the chat title or other projects. The URL is untrusted,
// so decoding re-checks everything.
type Wire = { v?: unknown; t?: unknown; s?: unknown; f?: unknown; c?: unknown; h?: unknown };

const toB64 = (s: string) => {
  let bin = "";
  for (const b of new TextEncoder().encode(s)) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
};
const fromB64 = (s: string) =>
  new TextDecoder().decode(Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0)));

export function encodeShare(p: Project, hideTitle: boolean): string {
  const w: Wire = { v: 2, t: hideTitle ? null : p.title, s: p.stage, f: p.firstMentioned, c: p.chats, h: p.hasCode };
  return toB64(JSON.stringify(w));
}

export function decodeShare(code: string, today = new Date().toISOString().slice(0, 10)): Project | null {
  let w: Wire;
  try {
    w = JSON.parse(fromB64(code));
  } catch {
    return null;
  }
  if (!w || typeof w !== "object" || w.v !== 2) return null;
  const titleOk = w.t === null || (typeof w.t === "string" && w.t.trim() !== "" && w.t.length <= 80);
  const stageOk = typeof w.s === "string" && (UNSHIPPED_STAGES as readonly string[]).includes(w.s);
  const chatsOk = Number.isInteger(w.c) && (w.c as number) >= 1 && (w.c as number) <= 9999;
  if (!titleOk || !stageOk || !chatsOk || typeof w.h !== "boolean" || !realDay(w.f) || w.f > today || w.f < FIRST_AI_CHAT) return null;
  return { title: w.t as string | null, stage: w.s as Stage, firstMentioned: w.f, chats: w.c as number, hasCode: w.h };
}

// The Unshipped card for one project. Everything on it is self-reported (read from the user's own AI or export), so it
// says so, sits on matte unminted stock and never carries a verified tier. It mints into a Deployership card when it ships.
export function unshippedCard(
  p: Project,
  opts: { source: string; date: string; provenance?: "Self-reported" | "Imported from history" },
): CardData {
  const provenance = opts.provenance ?? "Self-reported";
  const days = opts.date ? daysInProgress(p.firstMentioned, opts.date) : null;
  const receipt = (what: string, value: string, field: string) => ({ what, value, source: `${provenance}: ${opts.source}`, field, fetched: opts.date });
  return {
    slug: "unshipped",
    name: p.title ?? "Unshipped project",
    provenance,
    line: p.title ? "Not shipped yet" : "Title hidden by its builder",
    figure: days
      ? { amount: days.toLocaleString("en-US"), currency: false, label: days === 1 ? "Day in progress" : "Days in progress", note: `Since ${monthYear(p.firstMentioned)}` }
      : { amount: monthYear(p.firstMentioned), currency: false, label: "In progress since" },
    stats: [
      { value: STAGE_LABEL[p.stage], label: "Stage" },
      { value: p.chats.toLocaleString("en-US"), label: p.chats === 1 ? "Chat" : "Chats" },
      { value: p.hasCode ? "Yes" : "Not yet", label: "Code" },
    ],
    stamp: "Not yet shipped",
    fetched: opts.date,
    method: `Self-reported. Days in progress count from the first chat where this project came up. The stage and the code flag are what the builder's assistant read, checked by the builder. When it ships and the public record shows it, it mints into a Deployership card.`,
    receipts: [
      receipt("Days in progress", days ? String(days) : "not counted", `from first_mentioned ${p.firstMentioned}`),
      receipt("Stage", STAGE_LABEL[p.stage], "stage"),
      receipt("Chats", String(p.chats), "chats it came up in"),
      receipt("Code", p.hasCode ? "exists" : "none yet", "has_code"),
    ],
  };
}
