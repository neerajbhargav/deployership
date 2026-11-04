import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Card from "@/components/Card";
import { today } from "@/lib/cards.server";
import { milestoneParams, shownMilestone } from "@/lib/collection.server";
import { MILESTONES, milestoneCard, reachedLabel } from "@/lib/milestones";
import { proofCard } from "@/lib/proof";

type Props = { params: Promise<{ slug: string; milestone: string }> };

export const generateStaticParams = milestoneParams;

async function load(params: Props["params"]) {
  const { slug, milestone } = await params;
  const m = await shownMilestone(slug, milestone);
  if (!m) return null;
  const { data, tier } = proofCard(m.e, today());
  return { ...m, tier, card: milestoneCard(m.e, data.maker ?? m.e.maker.login, m.id, m.r) };
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const m = await load(params);
  if (!m) return {};
  const title = `${m.e.name}: ${MILESTONES[m.id].title}`;
  const description = `${MILESTONES[m.id].line}. ${reachedLabel(m.r)}. Every number links to its source.`;
  return { title: `${title} | Deployership`, description, openGraph: { title, description }, twitter: { card: "summary_large_image", title, description } };
}

export default async function MilestonePage({ params }: Props) {
  const m = await load(params);
  if (!m) notFound();
  const { e, id, r, card, tier } = m;
  const slug = encodeURIComponent(e.slug);

  return (
    <main className="mx-auto max-w-[1180px] px-4 pb-24 sm:px-8">

      <section className="grid items-center gap-12 pt-6 md:grid-cols-[minmax(0,1fr)_minmax(0,600px)] md:pt-14">
        <div className="md:order-2">
          <Card data={card} tier={tier ?? "unminted"} />
        </div>
        <div>
          <p className="text-[14px] text-ink-2">Milestone card</p>
          <h1 className="mt-1 font-display text-[44px] leading-[1.05] sm:text-[56px]">{MILESTONES[id].title}</h1>
          <p className="mt-3 text-[15px] text-ink-2">
            <a className="underline decoration-line underline-offset-4" href={`/p/${slug}`}>
              {e.name}
            </a>{" "}
            by {card.maker}. {MILESTONES[id].line}.
          </p>
          <p className="mt-6 font-display text-[22px] leading-snug">{reachedLabel(r)}</p>
          <p className="mt-2 max-w-[46ch] text-[14px] leading-relaxed text-ink-2">{card.method}</p>
          <p className="mt-6 flex flex-wrap gap-x-6 gap-y-2 text-[14px]">
            <a className="underline decoration-line underline-offset-4" href={`/p/${slug}`}>
              The full card
            </a>
            <a className="underline decoration-line underline-offset-4" href={`/app/${slug}`}>
              About the app
            </a>
            <a className="underline decoration-line underline-offset-4" href={`/b/${e.maker.login}`}>
              More from this builder
            </a>
          </p>
        </div>
      </section>

      <section className="mt-20 border-t border-line pt-10">
        <h2 className="font-display text-[28px]">Receipts</h2>
        <p className="mt-2 text-[14px] text-ink-2">The facts that crossed the threshold, as they read on the day the milestone was first seen.</p>
        <ul className="mt-6 grid gap-4">
          {card.receipts.map((x) => (
            <li key={x.what} className="grid gap-1 border-b border-line pb-4 sm:grid-cols-[220px_160px_minmax(0,1fr)] sm:gap-6">
              <span className="text-[15px]">{x.what}</span>
              <span className="font-display text-[17px] [font-variant-numeric:lining-nums_tabular-nums]">{x.value}</span>
              <span className="min-w-0 text-[13px] text-ink-2">
                <a href={x.url} className="break-all underline decoration-line underline-offset-4">
                  {x.source}
                </a>
                <br />
                {x.field}, read {x.fetched}
              </span>
            </li>
          ))}
        </ul>
      </section>
    </main>
  );
}
