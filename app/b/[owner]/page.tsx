import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Card from "@/components/Card";
import Thumb from "@/app/collection/Thumb";
import { TIER_NAME } from "@/lib/evidence";
import { today } from "@/lib/cards.server";
import { builderCard, builderOf, itemOf } from "@/lib/collection";
import { ownerCards, owners } from "@/lib/collection.server";

type Props = { params: Promise<{ owner: string }> };

export const generateStaticParams = async () => (await owners()).map((owner) => ({ owner }));

async function load(owner: string) {
  const cards = await ownerCards(owner);
  return cards.length ? builderOf(cards, today()) : null;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const b = await load((await params).owner);
  if (!b) return {};
  const title = `${b.name} on Deployership`;
  const description = `${b.line[0].toUpperCase()}${b.line.slice(1)}. Every number links to its source.`;
  return { title, description, openGraph: { title, description }, twitter: { card: "summary_large_image", title, description } };
}

export default async function BuilderPage({ params }: Props) {
  const b = await load((await params).owner);
  if (!b) notFound();
  const data = builderCard(b);
  const t = today();

  return (
    <main className="mx-auto max-w-[1180px] px-4 pb-24 sm:px-8">

      <section className="grid items-center gap-12 pt-6 md:grid-cols-[minmax(0,1fr)_minmax(0,600px)] md:pt-14">
        <div className="md:order-2">
          <Card data={data} tier={b.best ?? "unminted"} />
        </div>
        <div>
          <p className="text-[14px] text-ink-2">Builder card</p>
          <h1 className="mt-1 font-display text-[44px] leading-[1.05] sm:text-[56px]">{b.name}</h1>
          <p className="mt-3 text-[15px] text-ink-2">
            <a className="underline decoration-line underline-offset-4" href={`https://github.com/${b.login}`}>
              github.com/{b.login}
            </a>
            {b.x && (
              <>
                {", "}
                <a className="underline decoration-line underline-offset-4" href={`https://x.com/${b.x}`}>
                  @{b.x} on X
                </a>
              </>
            )}
          </p>
          <p className="mt-6 font-display text-[22px] leading-snug">{b.line[0].toUpperCase() + b.line.slice(1)}</p>
          <p className="mt-2 max-w-[46ch] text-[14px] leading-relaxed text-ink-2">
            Live means a release exists and the homepage answered in the last 7 days. Each finish is earned on the app&apos;s own card.
          </p>
        </div>
      </section>

      <section className="mt-20 border-t border-line pt-10" aria-labelledby="cards">
        <h2 id="cards" className="font-display text-[28px]">
          Cards
        </h2>
        <ul className="mt-6 grid grid-cols-2 gap-x-3 gap-y-8 md:grid-cols-3 md:gap-x-6">
          {b.cards.map(({ e, tier }) => {
            const i = itemOf(e, t);
            return (
              <li key={e.slug} className="min-w-0">
                <a href={`/p/${encodeURIComponent(e.slug)}`} className="group block">
                  <Thumb tier={tier ?? "unminted"} seed={e.slug} name={e.name} maker={i.maker} amount={i.figure.amount} label={i.figure.label} />
                  <p className="mt-3 text-[14px] group-hover:underline group-hover:decoration-line group-hover:underline-offset-4">
                    {e.name}, {tier ? TIER_NAME[tier] : "not verified"}
                  </p>
                  {e.desc && <p className="mt-0.5 truncate text-[13px] text-ink-2">{e.desc}</p>}
                </a>
              </li>
            );
          })}
        </ul>
      </section>

      <section className="mt-20 border-t border-line pt-10">
        <h2 className="font-display text-[28px]">Receipts</h2>
        <p className="mt-2 text-[14px] text-ink-2">Every number on the builder card, with the exact source it came from and when it was read.</p>
        <ul className="mt-6 grid gap-4">
          {data.receipts.map((r) => (
            <li key={r.what} className="grid gap-1 border-b border-line pb-4 sm:grid-cols-[220px_160px_minmax(0,1fr)] sm:gap-6">
              <span className="text-[15px]">{r.what}</span>
              <span className="font-display text-[17px] [font-variant-numeric:lining-nums_tabular-nums]">{r.value}</span>
              <span className="min-w-0 text-[13px] text-ink-2">
                <a href={r.url} className="break-all underline decoration-line underline-offset-4">
                  {r.source}
                </a>
                <br />
                {r.field}, read {r.fetched}
              </span>
            </li>
          ))}
        </ul>
        <a href={data.claimUrl} className="mt-6 inline-block text-[14px] underline decoration-line underline-offset-4">
          Builder? Claim or remove these cards
        </a>
      </section>
    </main>
  );
}
