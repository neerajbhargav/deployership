import type { Metadata } from "next";
import { today } from "@/lib/cards.server";
import { builderOf, itemOf, seriesSlots, shelfNote, shelves } from "@/lib/collection";
import { seriesFile, shownCards } from "@/lib/collection.server";
import type { CardEvidence } from "@/lib/proof";
import Collection, { type BuilderRef } from "./Collection";

export const metadata: Metadata = {
  title: "The collection | Deployership",
  description: "Mac apps with public code, each card earned from installs, releases and a live homepage.",
};

// Series reveals and tiers move with the clock: rebuild the page at most once an hour.
export const revalidate = 3600;

export default async function CollectionPage() {
  const t = today();
  const cards = await shownCards();
  const items = cards.map((e) => itemOf(e, t)).sort((a, b) => (b.installs ?? -1) - (a.installs ?? -1));
  const bySlug = new Map(items.map((i) => [i.slug, i]));
  const series = seriesSlots(seriesFile(), Date.now()).flatMap((s) => (s.slug && bySlug.has(s.slug) ? [bySlug.get(s.slug)!] : []));

  const byOwner = new Map<string, CardEvidence[]>();
  for (const e of cards) byOwner.set(e.maker.login, [...(byOwner.get(e.maker.login) ?? []), e]);
  const builders: BuilderRef[] = [...byOwner.values()]
    .filter((c) => c.length > 1)
    .map((c) => builderOf(c, t))
    .sort((a, b) => b.cards.length - a.cards.length || (b.installs ?? 0) - (a.installs ?? 0))
    .map((b) => ({
      login: b.login,
      name: b.name,
      cards: b.cards.length,
      best: b.best,
      amount: b.installs === null ? `${b.live} live` : b.installs.toLocaleString("en-US"),
      label: b.installs === null ? "Verified live" : "Homebrew installs, 12 months",
    }));

  const read = cards.map((e) => e.fetched_at).sort().at(-1)?.slice(0, 10);

  return (
    <main className="mx-auto max-w-[1180px] px-4 pb-24 sm:px-8">

      <section className="pt-8 sm:pt-14">
        <h1 className="font-display text-[44px] leading-[1.02] sm:text-[64px]">The collection</h1>
        <p className="mt-4 max-w-[50ch] text-[16px] leading-relaxed text-ink-2">
          {items.length} Mac apps with their code on GitHub. Every finish is earned from public evidence: installs, releases and a homepage that answers.
        </p>
        {read && <p className="mt-2 text-[13px] text-ink-2">Read {read} from Homebrew, GitHub, the Mac App Store and update feeds.</p>}
      </section>

      <Collection
        items={items}
        shelves={shelves(items, t, series).map((s) => ({
          id: s.id,
          title: s.title,
          caption: s.caption,
          slugs: s.items.map((i) => i.slug),
          notes: s.items.map((i) => shelfNote(s.id, i)),
        }))}
        builders={builders}
      />
    </main>
  );
}
