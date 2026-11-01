// /p/<slug>.md (rewritten here): the proof page as plain Markdown, for people and AI agents.
import { TIER_NAME } from "@/lib/evidence";
import { loadCard, today } from "@/lib/cards.server";
import { proofCard } from "@/lib/proof";

export async function GET(_req: Request, { params }: { params: Promise<{ slug: string }> }) {
  const e = loadCard((await params).slug);
  if (!e) return new Response("No card with that name.", { status: 404 });
  const { data, tier, reasons } = proofCard(e, today());
  const md = [
    `# ${e.name}`,
    "",
    `by ${data.maker} (https://github.com/${e.repo}). ${data.line}`,
    "",
    `Tier: ${tier ? TIER_NAME[tier] : "Not verified"}`,
    ...reasons.map((r) => `- ${r}`),
    "",
    "## Receipts",
    "",
    "| What | Value | Source | Field | Read |",
    "|---|---|---|---|---|",
    ...data.receipts.map((r) => `| ${r.what} | ${r.value} | ${r.url ?? r.source} | ${r.field} | ${r.fetched} |`),
    "",
    `Evidence fetched ${e.fetched_at}. Claim or remove this card: ${data.claimUrl}`,
    "",
  ].join("\n");
  return new Response(md, { headers: { "Content-Type": "text/markdown; charset=utf-8" } });
}
