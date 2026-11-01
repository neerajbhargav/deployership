// Unshipped import: the prompt the user runs in their own AI, and the validator for what it returns.
// Pure functions only. The pasted reply is parsed in the browser and never uploaded; only a share link's summary reaches our servers.
import type { CardData } from "@/components/Card";

export const STAGES = ["chat", "repo", "built", "building", "live"] as const;
export type Stage = (typeof STAGES)[number];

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

export const IMPORT_PROMPT = `Help me make my Unshipped card on Deployership.

First, check whether you can actually read my past conversations with you (chat history, memory, or a search over past chats). If you cannot, do not guess and do not use this conversation. Reply with exactly this and nothing else:
${NO_HISTORY_REPLY}

If you can, look through my past conversations and list the app, product or startup ideas I talked about. For each idea give:
- title: a short name, 6 words or fewer
- first_mentioned: the date of the first chat where it came up, as YYYY-MM-DD
- source_chat: the title of that chat, exactly as it appears in my chat list
- chats: how many separate chats it came up in
- stage: chat (only talked about), repo (I made a repo or project folder), built (I had a working version), building (I am still working on it), or live (people can use it at a public link or in a store)
- has_code: true only if the chats show code exists for it (a repo, a project folder or a working version), otherwise false
- cause_of_death: for ideas that are not building or live, the main reason it stopped: already_built (someone already built it), newer_idea (a newer idea showed up), payments_or_login_wall (hit the payments or login wall), scope_grew (scope kept growing), or never_left_chat (never left the chat). Use null for building or live ideas.

Rules:
- Only list an idea if you can see the chat it came from. Never invent a date, a chat title or an idea. Leave out anything you are unsure about.
- One entry per idea. If it came up in several chats, list it once and count the chats.
- Reply with only the JSON, in one code block, in this shape:

{"deployership":"unshipped/v1","history_access":true,"assistant":"ChatGPT, Claude or Gemini","ideas":[{"title":"","first_mentioned":"YYYY-MM-DD","source_chat":"","chats":1,"stage":"chat","has_code":false,"cause_of_death":"never_left_chat"}]}`;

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
  idea: "chat", discussed: "chat", proposed: "chat", exploring: "chat", parked: "chat", archived: "chat",
  prototype: "built", in_progress: "building", deployed: "live", shipped: "live", launched: "live",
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
  if (!stage) return `stage "${text(raw.stage)}" is not one of ${STAGES.join(", ")}`;
  const cause = text(raw.cause_of_death);
  if (cause && !Object.hasOwn(CAUSES, cause)) return `cause_of_death "${cause}" is not one of ${Object.keys(CAUSES).join(", ")}`;
  return {
    title: text(raw.title).slice(0, 80),
    firstMentioned: date,
    sourceChat,
    chats: Math.min(chats as number, 9999),
    stage,
    hasCode: raw.has_code === true,
    cause: stage !== "building" && stage !== "live" && cause ? (cause as Cause) : null,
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

export const BUILDERS = {
  lurker: { name: "The Lurker", line: "Reads every launch. Saves the ideas for later." },
  finisher: { name: "The Finisher", line: "Starts few, ships most." },
  architect: { name: "The Architect", line: "Plans it all. Builds a little." },
  repo_collector: { name: "The Repo Collector", line: "Ships code fast, ships URLs less often." },
  pivoter: { name: "The Pivoter", line: "Moves on the moment the ground shifts." },
  serial_starter: { name: "The Serial Starter", line: "Always one new idea away." },
} as const;
export type Builder = keyof typeof BUILDERS;

export type Summary = {
  ideas: number;
  gotCode: number;
  live: number;
  pipeline: Record<Stage, number>;
  // title is null when hidden; sourceChat is null on a shared card (it never travels in the link).
  comeback: { title: string | null; chats: number; since: string; sourceChat: string | null } | null;
  topCause: { cause: Cause; count: number; of: number } | null;
  builder: Builder;
};

const stopped = (i: Idea) => i.stage !== "building" && i.stage !== "live";

// Fixed rules, first match wins, so two cards with the same counts always get the same type.
function builderType(s: Omit<Summary, "builder">): Builder {
  if (s.ideas < 5) return "lurker";
  if (s.live / s.ideas >= 0.3 || (s.gotCode >= 3 && s.live / s.gotCode >= 0.5)) return "finisher";
  if (s.gotCode / s.ideas < 0.25) return "architect";
  if (s.gotCode / s.ideas >= 0.5 && s.live / s.gotCode < 0.35) return "repo_collector";
  if (s.topCause?.cause === "newer_idea" || s.topCause?.cause === "already_built") return "pivoter";
  return "serial_starter";
}

export function summarize(ideas: Idea[]): Summary {
  const pipeline = Object.fromEntries(STAGES.map((st) => [st, ideas.filter((i) => i.stage === st).length])) as Record<Stage, number>;
  const top = [...ideas].sort((a, b) => b.chats - a.chats || a.firstMentioned.localeCompare(b.firstMentioned))[0];
  const dead = ideas.filter(stopped);
  const causes = (Object.keys(CAUSES) as Cause[]).map((cause) => ({ cause, count: dead.filter((i) => i.cause === cause).length }));
  const cause = causes.reduce((best, c) => (c.count > best.count ? c : best), causes[0]);
  return summaryFromCounts(
    pipeline,
    ideas.filter((i) => i.hasCode).length,
    top && top.chats >= 2 ? { title: top.title, chats: top.chats, since: top.firstMentioned, sourceChat: top.sourceChat } : null,
    cause.count ? { ...cause, of: dead.length } : null,
  );
}

export function summaryFromCounts(
  pipeline: Record<Stage, number>,
  gotCode: number,
  comeback: Summary["comeback"] = null,
  topCause: Summary["topCause"] = null,
): Summary {
  const ideas = STAGES.reduce((n, st) => n + pipeline[st], 0);
  const s = { ideas, gotCode, live: pipeline.live, pipeline, comeback, topCause };
  return { ...s, builder: builderType(s) };
}

// Share link: only the summary travels, never the idea list or chat titles. The URL is untrusted, so decoding re-checks everything.
type Wire = { p?: unknown; g?: unknown; c?: unknown; d?: unknown };

const toB64 = (s: string) => {
  let bin = "";
  for (const b of new TextEncoder().encode(s)) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
};
const fromB64 = (s: string) =>
  new TextDecoder().decode(Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0)));

export function encodeShare(s: Summary, hideTitles: boolean): string {
  const w: Wire = { p: STAGES.map((st) => s.pipeline[st]), g: s.gotCode };
  if (s.comeback) w.c = [hideTitles ? null : s.comeback.title, s.comeback.chats, s.comeback.since];
  if (s.topCause) w.d = [s.topCause.cause, s.topCause.count, s.topCause.of];
  return toB64(JSON.stringify(w));
}

export function decodeShare(code: string): Summary | null {
  let w: Wire;
  try {
    w = JSON.parse(fromB64(code));
  } catch {
    return null;
  }
  const whole = (n: unknown, min: number, max: number): n is number => Number.isInteger(n) && (n as number) >= min && (n as number) <= max;
  if (!w || !Array.isArray(w.p) || w.p.length !== STAGES.length || !w.p.every((n) => whole(n, 0, 99999))) return null;
  const pipeline = Object.fromEntries(STAGES.map((st, k) => [st, (w.p as number[])[k]])) as Record<Stage, number>;
  const ideas = (w.p as number[]).reduce((a, b) => a + b, 0);
  if (!ideas || !whole(w.g, 0, ideas)) return null;

  let comeback: Summary["comeback"] = null;
  if (w.c !== undefined) {
    if (!Array.isArray(w.c)) return null;
    const [title, chats, since] = w.c;
    const titleOk = title === null || (typeof title === "string" && title.trim() !== "" && title.length <= 80);
    if (!titleOk || !whole(chats, 2, 9999) || typeof since !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(since)) return null;
    comeback = { title, chats, since, sourceChat: null };
  }

  let topCause: Summary["topCause"] = null;
  if (w.d !== undefined) {
    if (!Array.isArray(w.d)) return null;
    const [cause, count, of] = w.d;
    const dead = pipeline.chat + pipeline.repo + pipeline.built;
    if (typeof cause !== "string" || !Object.hasOwn(CAUSES, cause) || !whole(of, 1, dead) || of !== dead || !whole(count, 1, of)) return null;
    topCause = { cause: cause as Cause, count, of };
  }

  return summaryFromCounts(pipeline, w.g as number, comeback, topCause);
}

export const STAGE_LABEL: Record<Stage, string> = { chat: "Chat only", repo: "Repo", built: "Built", building: "Building", live: "Live" };
const pct = (a: number, b: number) => `${Math.round((a / b) * 100)}%`;
const monthYear = (d: string) => new Date(`${d}T00:00:00Z`).toLocaleDateString("en-US", { month: "short", year: "numeric", timeZone: "UTC" });

// The Unshipped card for a summary. `source` names where the ideas came from; it is printed on the receipts.
// Unshipped counts are self-reported (pasted from the user's own AI), so the card says so and never carries a verified tier.
export function unshippedCard(s: Summary, opts: { hideTitles: boolean; source: string; date: string; dropped?: number }): CardData {
  const { comeback, topCause } = s;
  const builder = BUILDERS[s.builder];
  const facts: NonNullable<CardData["facts"]> = [];
  if (comeback)
    facts.push({
      label: "Keep coming back to",
      value: opts.hideTitles || comeback.title === null ? null : comeback.title,
      note: `${comeback.chats} chats, since ${monthYear(comeback.since)}`,
    });
  if (topCause) facts.push({ label: "Top cause of death", value: CAUSES[topCause.cause], note: `${topCause.count} of ${topCause.of} ideas` });
  facts.push({ label: "Builder type", value: builder.name, note: builder.line });

  const receipt = (what: string, value: string, field: string) => ({ what, value, source: `Self-reported: ${opts.source}`, field, fetched: opts.date });
  return {
    slug: "unshipped",
    name: "Unshipped",
    provenance: "Self-reported",
    line: "Ideas from your AI chats",
    figure: { amount: String(s.ideas), currency: false, label: `Ideas, ${s.gotCode} got code, ${s.live} live` },
    stats: [],
    facts,
    pipeline: STAGES.map((st) => ({ label: STAGE_LABEL[st], count: s.pipeline[st] })),
    stamp: "Unminted",
    fetched: opts.date,
    method: `Counted from the ideas your assistant listed, each with a date and a chat title${opts.dropped ? `; ${opts.dropped} without one were left out` : ""}. Builder type and cause of death come from fixed lists.`,
    receipts: [
      receipt("Ideas", String(s.ideas), "ideas with a date and a chat title"),
      receipt("Got code", String(s.gotCode), "ideas marked has_code: true"),
      receipt("Live", String(s.live), "stage live"),
      ...(comeback
        ? [receipt("Keep coming back to", `${comeback.chats} chats`, opts.hideTitles || !comeback.sourceChat ? `first ${comeback.since}` : `first ${comeback.since} in "${comeback.sourceChat}"`)]
        : []),
      ...(topCause ? [receipt("Top cause of death", `${topCause.count} of ${topCause.of}`, CAUSES[topCause.cause])] : []),
      receipt("Builder type", builder.name, `${pct(s.gotCode, s.ideas)} got code, ${s.gotCode ? pct(s.live, s.gotCode) : "0%"} of those live`),
    ],
  };
}
