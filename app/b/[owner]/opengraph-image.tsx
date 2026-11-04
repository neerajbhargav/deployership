// Link preview for /b/<owner>: the builder card, flat, in the finish of their best card.
import { today } from "@/lib/cards.server";
import { builderCard, builderOf } from "@/lib/collection";
import { OG_SIZE, ogCard } from "@/lib/collection-og";
import { ownerCards, owners } from "@/lib/collection.server";

export const size = OG_SIZE;
export const contentType = "image/png";
export const alt = "Deployership builder card";
export const generateStaticParams = async () => (await owners()).map((owner) => ({ owner }));

export default async function Image({ params }: { params: Promise<{ owner: string }> }) {
  const cards = await ownerCards((await params).owner);
  if (!cards.length) return new Response("No builder with that name.", { status: 404 });
  const b = builderOf(cards, today());
  const data = builderCard(b);
  return ogCard({
    finish: b.best ?? "unminted",
    corner: "Builder card",
    name: data.name,
    maker: data.line,
    line: b.line[0].toUpperCase() + b.line.slice(1),
    amount: data.figure.amount,
    label: `${data.figure.label}, ${data.figure.note ?? ""}`.replace(/, $/, ""),
    stats: data.stats,
    foot: [`${b.login} ${data.fetched}`, data.stamp ?? ""],
    seal: data.seal ?? "Builder",
  });
}
