// Link preview for /m/<slug>/<milestone>: the milestone card, flat, in the app's earned finish.
import { today } from "@/lib/cards.server";
import { OG_SIZE, ogCard } from "@/lib/collection-og";
import { milestoneParams, shownMilestone } from "@/lib/collection.server";
import { MILESTONES, milestoneCard } from "@/lib/milestones";
import { proofCard } from "@/lib/proof";

export const size = OG_SIZE;
export const contentType = "image/png";
export const alt = "Deployership milestone card";
export const generateStaticParams = milestoneParams;

export default async function Image({ params }: { params: Promise<{ slug: string; milestone: string }> }) {
  const { slug, milestone } = await params;
  const m = await shownMilestone(slug, milestone);
  if (!m) return new Response("No milestone with that name.", { status: 404 });
  const { data, tier } = proofCard(m.e, today());
  const card = milestoneCard(m.e, data.maker ?? m.e.maker.login, m.id, m.r);
  return ogCard({
    finish: tier ?? "unminted",
    corner: "Milestone card",
    name: card.name,
    maker: card.maker ?? "",
    line: card.line,
    amount: card.figure.amount,
    label: card.figure.label,
    stats: card.stats,
    foot: [`${m.e.slug} ${card.fetched}`, MILESTONES[m.id].title],
    seal: MILESTONES[m.id].seal,
  });
}
