// The idea tracker: board stages, saving an Unshipped import, the public idea card, and the resurrect brief.
// Pure and client-safe. Relative imports with .ts so node --test can load it.
import type { CardData, Receipt } from "@/components/Card";
import { CAUSES, parseImport, type Cause, type Idea, type Stage } from "./unshipped.ts";
import { fmtDay, fmtDue, isDue, type Pledge } from "./pledges.ts";

// The ~/ideas-board statuses, in its order. "deployed" reads as Live, the word the cards use.
export const BOARD_STAGES = ["proposed", "exploring", "building", "built", "repo", "deployed", "parked", "archived"] as const;
export type BoardStage = (typeof BOARD_STAGES)[number];
export const BOARD_LABEL: Record<BoardStage, string> = {
  proposed: "Proposed",
  exploring: "Exploring",
  building: "Building",
  built: "Built",
  repo: "Repo",
  deployed: "Live",
  parked: "Parked",
  archived: "Archived",
};
const FROM_UNSHIPPED: Record<Stage, BoardStage> = { chat: "proposed", repo: "repo", built: "built", building: "building", live: "deployed" };

export type Provenance = "self_reported" | "imported_history";
export const PROVENANCE: Record<Provenance, string> = { self_reported: "Self-reported", imported_history: "Imported from history" };

export type IdeaRow = {
  id: string;
  user_id: string;
  title: string;
  one_liner: string | null;
  problem: string | null;
  details: string | null;
  next_step: string | null;
  stage: BoardStage;
  first_mentioned: string | null;
  source_chat: string | null;
  chats: number | null;
  has_code: boolean;
  cause: Cause | null;
  repo: string | null;
  live_url: string | null;
  provenance: Provenance;
  published: boolean;
  hide_title: boolean;
  created_at: string;
};
type Insert = Pick<IdeaRow, "title" | "first_mentioned" | "source_chat" | "chats" | "stage" | "has_code" | "cause" | "provenance">;

/** What a stranger may see: the shape public.idea_card() returns, with the pledge nested. */
export type PublicIdea = Pick<IdeaRow, "id" | "one_liner" | "problem" | "stage" | "first_mentioned" | "chats" | "has_code" | "repo" | "live_url" | "provenance" | "created_at"> & {
  title: string | null;
  interested: number;
  pledge: Pledge | null;
};

// ---------- Save to my board ----------
/** The ideas as Unshipped JSON, so the server re-checks them with the same validator as a pasted reply. */
export const toWire = (ideas: Idea[]) =>
  JSON.stringify({
    deployership: "unshipped/v1",
    history_access: true,
    ideas: ideas.map((i) => ({ title: i.title, first_mentioned: i.firstMentioned, source_chat: i.sourceChat, chats: i.chats, stage: i.stage, has_code: i.hasCode, cause_of_death: i.cause })),
  });

export function importIdeas(text: string, now = new Date(), provenance: Provenance = "self_reported") {
  const r = parseImport(text, now);
  if (!r.ok) return r;
  if (r.ideas.length > 500) return { ok: false as const, error: "That is more than 500 ideas. Save them in smaller batches." };
  const rows: Insert[] = r.ideas.map((i) => ({
    title: i.title,
    first_mentioned: i.firstMentioned,
    source_chat: i.sourceChat,
    chats: i.chats,
    stage: FROM_UNSHIPPED[i.stage],
    has_code: i.hasCode,
    cause: i.cause,
    provenance,
  }));
  return { ok: true as const, rows, dropped: r.dropped };
}

// ---------- The public card ----------
type CardRow = Omit<PublicIdea, "pledge" | "interested"> & {
  interested: number | string;
  pledge_due_at: string | null;
  pledge_created_at: string | null;
  pledge_repo: string | null;
  pledge_live_url: string | null;
  pledge_outcome: Pledge["outcome"];
  pledge_evidence: Pledge["evidence"];
  pledge_evaluated_at: string | null;
};

export const fromCardRow = (r: CardRow): PublicIdea => ({
  id: r.id, title: r.title, one_liner: r.one_liner, problem: r.problem, stage: r.stage, first_mentioned: r.first_mentioned,
  chats: r.chats, has_code: r.has_code, repo: r.repo, live_url: r.live_url, provenance: r.provenance, created_at: r.created_at,
  interested: Number(r.interested),
  pledge: r.pledge_due_at
    ? { due_at: r.pledge_due_at, created_at: r.pledge_created_at!, repo: r.pledge_repo, live_url: r.pledge_live_url, outcome: r.pledge_outcome, evidence: r.pledge_evidence, evaluated_at: r.pledge_evaluated_at }
    : null,
});

/** The owner's preview: masked exactly as public.idea_card() masks it. */
export const ownerPreview = (i: IdeaRow, interested: number, pledge: Pledge | null): PublicIdea => ({
  id: i.id, title: i.hide_title ? null : i.title, one_liner: i.one_liner, problem: i.problem, stage: i.stage,
  first_mentioned: i.first_mentioned, chats: i.chats, has_code: i.has_code, repo: i.repo, live_url: i.live_url,
  provenance: i.provenance, created_at: i.created_at, interested, pledge,
});

export const interestLine = (n: number) => (n === 1 ? "1 person is interested" : `${n.toLocaleString("en-US")} people are interested`);
const monthYear = (d: string) => new Date(d.length === 10 ? `${d}T00:00:00Z` : d).toLocaleDateString("en-US", { month: "short", year: "numeric", timeZone: "UTC" });
const plural = (n: number, w: string) => `${n} ${w}${n === 1 ? "" : "s"}`;

function pledgeStat(p: Pledge, now: Date) {
  if (p.outcome) return { label: `Pledge, due ${fmtDay(p.due_at)}`, value: p.outcome === "shipped" ? "Shipped" : "Not shipped" };
  return { label: isDue(p, now) ? "Pledge due, checking" : "Ship by", value: fmtDay(p.due_at) };
}

// The Unshipped card for a saved project (DECISIONS.md #43): days in progress lead, then stage, start, interest and any pledge.
// Self-reported, on matte unminted stock; it mints into a Deployership card when the project ships.
export function ideaCard(p: PublicIdea, now: Date): CardData {
  const today = now.toISOString().slice(0, 10);
  const owner = "Self-reported by the owner";
  const since = p.first_mentioned ?? p.created_at.slice(0, 10);
  const days = Math.max(1, Math.floor((Date.parse(`${today}T00:00:00Z`) - Date.parse(`${since}T00:00:00Z`)) / 86_400_000) + 1);
  // Stats, not facts: the bottom row then leaves room for the seal, as on a shipped card. Short values only.
  const stats: CardData["stats"] = [
    { label: "Stage", value: BOARD_LABEL[p.stage] },
    { label: "Interested", value: p.interested.toLocaleString("en-US") },
    ...(p.pledge ? [pledgeStat(p.pledge, now)] : []),
  ];

  const receipts: Receipt[] = [
    { what: "Days in progress", value: String(days), source: p.first_mentioned && p.provenance === "imported_history" ? "Imported from the owner's chat history" : owner, field: p.first_mentioned ? `from first_mentioned ${p.first_mentioned}` : `from when it was added, ${since}`, fetched: today },
    { what: "Interest", value: String(p.interested), source: "Deployership votes", field: "signed-in accounts, one each; interest, not demand", fetched: today },
    { what: "Stage", value: BOARD_LABEL[p.stage], source: owner, field: "stage", fetched: today },
    p.repo
      ? { what: "Code", value: p.repo, source: `github.com/${p.repo}`, url: `https://github.com/${p.repo}`, field: "repo linked by the owner", fetched: today }
      : { what: "Code", value: p.has_code ? "exists" : "none yet", source: owner, field: "has_code", fetched: today },
    ...(p.chats ? [{ what: "Chats", value: String(p.chats), source: p.provenance === "imported_history" ? "Imported from the owner's chat history" : owner, field: plural(p.chats, "chat"), fetched: today }] : []),
    ...(p.live_url ? [{ what: "Live link", value: p.live_url.replace(/^https?:\/\//, ""), source: owner, url: p.live_url, field: "linked by the owner", fetched: today }] : []),
    ...(p.pledge
      ? [
          { what: "Pledge", value: fmtDue(p.pledge.due_at), source: "Pledged by the owner", field: "deadline, fixed when pledged", fetched: p.pledge.created_at.slice(0, 10) },
          ...(p.pledge.evidence ?? []).map((e) => ({ what: e.what, value: e.value, source: e.source_url.replace(/^https?:\/\//, ""), url: e.source_url, field: e.field, fetched: e.fetched_at.slice(0, 10) })),
        ]
      : []),
  ];

  return {
    slug: p.id.slice(0, 8),
    name: p.title ?? "Unshipped project",
    provenance: PROVENANCE[p.provenance],
    line: p.one_liner ?? (p.title ? "Not shipped yet" : "Title hidden by its owner"),
    figure: { amount: days.toLocaleString("en-US"), currency: false, label: days === 1 ? "Day in progress" : "Days in progress", note: `Since ${monthYear(since)}` },
    stats,
    stamp: "Not yet shipped",
    fetched: today,
    method: `Self-reported. Days in progress count from the first chat where the project came up, or from when it was added. Interest counts signed-in accounts that said they'd use this, one each; it is interest, not demand${p.pledge?.evidence ? ". The pledge outcome comes from the evidence read after the deadline" : ""}. When it ships, it mints into a Deployership card.`,
    receipts,
  };
}

// ---------- Resurrect: a build brief and a starter prompt, from the idea's own fields (DECISIONS.md #22) ----------
const GUARD: Record<Cause | "none", string> = {
  scope_grew: "Last time the scope kept growing. Build one feature only, and list everything else under Later.",
  payments_or_login_wall: "Last time it stopped at payments or sign-in. Ship the first version without sign-in or payments.",
  already_built: "Something like it already exists. Name the closest products first, then say in one sentence what this version does differently.",
  newer_idea: "Last time a newer idea took over. Aim for a working version today, before starting anything else.",
  never_left_chat: "It never left the chat before. Get a running version on screen before polishing anything.",
  none: "Keep the first version small enough to finish today.",
};

export function buildBrief(i: IdeaRow, answers: { problem: string | null; workaround: string | null }[] = []): string {
  const lines = [`# ${i.title}`];
  if (i.one_liner) lines.push("", i.one_liner);
  lines.push("", "## Problem", i.problem || "Not written down yet.");
  lines.push("", "## What exists today", `- Stage: ${BOARD_LABEL[i.stage]}`);
  lines.push(`- Code: ${i.repo ? `a repo at github.com/${i.repo}` : i.has_code ? "some code exists, no repo linked" : "none yet"}`);
  lines.push(`- Live: ${i.live_url ?? "not live"}`);
  if (i.first_mentioned) lines.push(`- First mentioned ${i.first_mentioned}${i.source_chat ? ` in "${i.source_chat}"` : ""}${i.chats ? `, in ${plural(i.chats, "chat")}` : ""}`);
  if (i.cause) lines.push(`- Why it stopped: ${CAUSES[i.cause]}`);
  const said = answers.filter((a) => a.problem || a.workaround).slice(0, 5);
  if (said.length) {
    lines.push("", `## What interested people said (${said.length})`);
    for (const a of said) lines.push(`- ${[a.problem && `Problem: ${a.problem}`, a.workaround && `Uses today: ${a.workaround}`].filter(Boolean).join(". ")}`);
  }
  if (i.next_step) lines.push("", "## Next step", i.next_step);
  if (i.details) lines.push("", "## Notes", i.details);
  return lines.join("\n");
}

export function starterPrompt(i: IdeaRow, tool: "claude-code" | "lovable", answers: Parameters<typeof buildBrief>[1] = []): string {
  const brief = buildBrief(i, answers);
  const guard = GUARD[i.cause ?? "none"];
  if (tool === "claude-code")
    return [
      "Help me build a project from my own notes. Read the brief below, then:",
      "1. Propose the smallest version that solves the problem for one person, in five steps or fewer, and wait for my OK.",
      "2. Build it in this folder with well-known tools. Run it before you say it works.",
      `3. ${guard}`,
      "",
      brief,
    ].join("\n");
  return [
    `Build ${i.title}${i.one_liner ? `: ${i.one_liner}` : ""}.`,
    i.problem ? `The problem: ${i.problem}` : "",
    `Make the first version one screen that does the core job${i.next_step ? ` (${i.next_step})` : ""}. ${guard}`,
    "Use real copy, not placeholder text.",
    "",
    "More context from my notes:",
    brief,
  ]
    .filter((l, k, all) => l !== "" || all[k - 1] !== "")
    .join("\n");
}

// ---------- Auth redirect ----------
/** Where to send someone after sign-in: a page on this site, never another host. */
export function safeNext(next: string | null | undefined, origin: string): string {
  if (!next) return "/ideas";
  try {
    const u = new URL(next, origin);
    return u.origin === origin ? u.pathname + u.search : "/ideas";
  } catch {
    return "/ideas";
  }
}

export { fmtDay };
