// /app/<slug>/md: the plain-English app page as Markdown, for people and AI agents.
import { appFacts } from "@/lib/collection";
import { milestoneFile, shownCard } from "@/lib/collection.server";
import { MILESTONES, reachedLabel, type MilestoneId, type Reached } from "@/lib/milestones";
import { claimUrl } from "@/lib/proof";

export async function GET(_req: Request, { params }: { params: Promise<{ slug: string }> }) {
  const e = await shownCard((await params).slug);
  if (!e) return new Response("No app with that name.", { status: 404 });
  const { sections } = appFacts(e);
  const cell = (s: string) => s.replace(/\|/g, "\\|");
  const reached = Object.entries(milestoneFile().milestones[e.slug] ?? {}) as [MilestoneId, Reached][];
  const md = [
    `# ${e.name}`,
    "",
    `${e.desc ? `${e.desc} (Homebrew's description). ` : ""}By ${e.maker.name ?? e.maker.login}, https://github.com/${e.repo}.`,
    "",
    "Facts only, each with its source and the date it was read. No ratings, no verdicts.",
    "",
    ...sections.flatMap((s) => [
      `## ${s.title}`,
      "",
      "| What | Fact | Source | Read |",
      "|---|---|---|---|",
      ...s.rows.map((r) => `| ${cell(r.label)} | ${cell(r.code ? `\`${r.value}\`` : r.value)}${r.note ? ` (${cell(r.note)})` : ""} | ${r.source.url} | ${r.source.read} |`),
      "",
    ]),
    ...(reached.length ? ["## Milestones", "", ...reached.map(([id, r]) => `- ${MILESTONES[id].title}: ${MILESTONES[id].line}. ${reachedLabel(r)}.`), ""] : []),
    `Card and receipts: /p/${encodeURIComponent(e.slug)}. Claim or remove: ${claimUrl(e.slug)}`,
    "",
  ].join("\n");
  return new Response(md, { headers: { "Content-Type": "text/markdown; charset=utf-8" } });
}
