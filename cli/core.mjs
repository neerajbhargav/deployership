// Shared by `npx deployership` and the export import on /unshipped (accurate mode).
// The user's own AI groups chats into ideas; this file makes the chat list it reads and checks what it sends back.
// Every date, source chat title and chat count on the card comes from the chat list, never from the AI.

const FIRST_AI_CHAT = "2022-11-30"; // same floor as lib/unshipped.ts
const SIGNAL = /\b(deploy(ed|ing)?|launch(ed)?|went live|is live|github|repo|vercel|netlify|app store|testflight|domain|shipped|npm|prototype|mvp)\b/i;

const clean = (s, max) => {
  const t = String(s ?? "").replace(/\s+/g, " ").replace(/\|/g, "/").trim();
  return t.length > max ? `${t.slice(0, max - 1)}…` : t;
};
const same = (a, b) => clean(a, 999).toLowerCase() === clean(b, 999).toLowerCase();

/** Sessions to numbered chats, oldest first. A session with no message and no title, or no real date, is left out. */
export function makeChats(sessions) {
  return sessions
    .map((s) => {
      const messages = (s.messages ?? []).map((m) => clean(m, 4000)).filter(Boolean);
      const first = clean(messages[0] ?? "", 100);
      const later = messages.slice(1).find((m) => SIGNAL.test(m));
      const chat = { date: String(s.date ?? ""), title: clean(s.title, 80) || clean(first, 60), first, later: later ? clean(later, 100) : "" };
      return s.where === undefined ? chat : { ...chat, where: clean(s.where, 60) };
    })
    .filter((c) => c.first && /^\d{4}-\d{2}-\d{2}$/.test(c.date) && c.date >= FIRST_AI_CHAT)
    .sort((a, b) => a.date.localeCompare(b.date))
    .map((c, i) => ({ id: `c${i + 1}`, ...c }));
}

/** One line per chat. `later` is a later message of the user's that mentions code, a repo or a launch. */
export function digest(chats) {
  const where = chats.some((c) => c.where);
  const head = ["id", "date", ...(where ? ["where"] : []), "title", "first message", "later message"].join(" | ");
  const line = (c) => [c.id, c.date, ...(where ? [c.where ?? ""] : []), c.title, c.first, c.later ? `later: ${c.later}` : ""].join(" | ");
  return [head, ...chats.map(line)].join("\n");
}

export function historyPrompt(chats) {
  return `Help me make Unshipped cards on Deployership for the projects I'm working on.

Below is a list of my past AI chats, from my own history. Each line has a chat id, the date the chat started, its title, my first message (cut short) and sometimes a later message of mine (cut short).

Find the apps, products or projects I am still working on that have not shipped yet. Leave out projects that are already live (people can use them at a public link or in a store) and projects I stopped working on. For each project give:
- title: a short name, 6 words or fewer
- chats: the ids of every chat in the list where it came up, like ["c12","c40"]
- source_chat: the title of one of those chats, copied exactly from the list
- first_mentioned: that chat's date, copied exactly from the list
- stage: planning (talked through, nothing built yet), started (a repo or project folder exists), building (I am actively building it), or built (a working version exists, not public yet)
- has_code: true only if the chats show code exists for it (a repo, a project folder or a working version), otherwise false

Rules:
- Use only the chats in the list. Never invent an id, a date, a title or a project. Leave out anything you are unsure about.
- One entry per project. If it came up in several chats, list it once with all of their ids.
- Reply with only the JSON, in one code block, in this shape:

{"deployership":"history/v1","ideas":[{"title":"","chats":["c1"],"source_chat":"","first_mentioned":"YYYY-MM-DD","stage":"building","has_code":true}]}

Chat list:
${digest(chats)}`;
}

// Why an idea fails the check against the chat list, or the listed chats when it passes.
function cited(raw, byId) {
  const ids = Array.isArray(raw.chats) ? [...new Set(raw.chats.filter((id) => typeof id === "string"))] : [];
  if (!ids.length) return "no chat ids";
  const unknown = ids.find((id) => !byId.has(id));
  if (unknown) return `chat ${unknown} is not in your chat list`;
  if (typeof raw.source_chat !== "string" || !raw.source_chat.trim()) return "no source chat title";
  if (typeof raw.first_mentioned !== "string" || !raw.first_mentioned.trim()) return "no date";
  const listed = ids.map((id) => byId.get(id)).sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id, "en", { numeric: true }));
  if (!listed.some((c) => same(c.title, raw.source_chat) && c.date === raw.first_mentioned.trim()))
    return `"${clean(raw.source_chat, 80)}" on ${clean(raw.first_mentioned, 20)} is not one of the chats it lists`;
  return listed;
}

/** Checks the AI's reply against the chat list. Passing ideas come back as an unshipped/v1 reply for parseImport. */
export function checkReply(text, chats, assistant = null) {
  const at = text.indexOf('"deployership"');
  const start = at < 0 ? -1 : text.lastIndexOf("{", at);
  const end = text.lastIndexOf("}");
  if (start < 0 || end < start) return { ok: false, error: "No JSON found. Paste the whole block your assistant returned, from { to }." };
  let d;
  try {
    d = JSON.parse(text.slice(start, end + 1));
  } catch {
    return { ok: false, error: "The JSON in the reply doesn't parse. Ask your assistant to send only the JSON block again." };
  }
  if (d?.deployership === "unshipped/v1")
    return { ok: false, error: "This reply came from the quick prompt, so it can't be checked against your chats. Copy the prompt with your chat list and run that." };
  if (d?.deployership !== "history/v1" || !Array.isArray(d.ideas))
    return { ok: false, error: 'The JSON is missing "deployership": "history/v1" or its "ideas" list. Copy the prompt with your chat list and run it again.' };

  const byId = new Map(chats.map((c) => [c.id, c]));
  const ideas = [];
  const dropped = [];
  for (const raw of d.ideas) {
    const r = raw && typeof raw === "object" ? raw : {};
    const title = typeof r.title === "string" ? r.title.trim() : "";
    if (!title) {
      dropped.push({ title: "(untitled)", reason: "no title" });
      continue;
    }
    const listed = cited(r, byId);
    if (typeof listed === "string") {
      dropped.push({ title, reason: listed });
      continue;
    }
    ideas.push({
      title,
      first_mentioned: listed[0].date,
      source_chat: listed[0].title,
      chats: listed.length,
      stage: r.stage,
      has_code: r.has_code === true,
    });
  }
  return { ok: true, json: { deployership: "unshipped/v1", history_access: true, assistant, ideas }, dropped };
}
