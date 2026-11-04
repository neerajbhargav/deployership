// Every card on file, with its earned tier, read at build time. Server only (lib/cards.server reads data/cards).
import { cardSlugs, loadCard, today } from "@/lib/cards.server";
import type { EarnedTier } from "@/lib/evidence";
import { proofCard } from "@/lib/proof";

export const TIER_ORDER: EarnedTier[] = ["secret", "gold", "holo", "foil", "common"];

export function catalog() {
  const day = today();
  const cards = cardSlugs().map((slug) => {
    const e = loadCard(slug)!;
    return { e, ...proofCard(e, day) };
  });
  const count = (t: EarnedTier) => cards.filter((c) => c.tier === t).length;
  return { day, cards, counts: Object.fromEntries(TIER_ORDER.map((t) => [t, count(t)])) as Record<EarnedTier, number> };
}

export const finderItems = (cards: ReturnType<typeof catalog>["cards"]) =>
  cards.map((c) => ({ slug: c.e.slug, name: c.e.name, maker: c.data.maker ?? c.e.maker.login, repo: c.e.repo })).sort((a, b) => a.name.localeCompare(b.name));
