import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Thumb from "@/app/collection/Thumb";
import { TIER_NAME } from "@/lib/evidence";
import { cardSlugs, today } from "@/lib/cards.server";
import { appFacts, itemOf } from "@/lib/collection";
import { milestoneFile, shownCard } from "@/lib/collection.server";
import { MILESTONES, reachedLabel, type MilestoneId, type Reached } from "@/lib/milestones";
import { claimUrl } from "@/lib/proof";

type Props = { params: Promise<{ slug: string }> };

export const generateStaticParams = () => cardSlugs().map((slug) => ({ slug }));

const host = (url: string) => new URL(url).host;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const e = await shownCard((await params).slug);
  if (!e) return {};
  const title = `${e.name}: is it maintained, who makes it, how to install it`;
  const description = `${e.desc ?? e.name}. Dates, counts and sources for ${e.name} by ${e.maker.name ?? e.maker.login}.`;
  return { title: `${title} | Deployership`, description, openGraph: { title, description } };
}

export default async function AppPage({ params }: Props) {
  const e = await shownCard((await params).slug);
  if (!e) notFound();
  const item = itemOf(e, today());
  const { sections } = appFacts(e);
  const slug = encodeURIComponent(e.slug);
  const reached = Object.entries(milestoneFile().milestones[e.slug] ?? {}) as [MilestoneId, Reached][];

  return (
    <main className="mx-auto max-w-[1180px] px-4 pb-24 sm:px-8">

      <section className="grid items-end gap-10 pt-6 md:grid-cols-[minmax(0,1fr)_340px] md:pt-14">
        <div>
          <h1 className="font-display text-[44px] leading-[1.05] sm:text-[64px]">{e.name}</h1>
          {e.desc && (
            <p className="mt-3 text-[17px] leading-relaxed">
              {e.desc}
              <span className="text-ink-2">
                , in{" "}
                <a className="underline decoration-line underline-offset-4" href={`https://formulae.brew.sh/cask/${e.slug}`}>
                  Homebrew&apos;s words
                </a>
              </span>
            </p>
          )}
          <p className="mt-1 text-[15px] text-ink-2">
            by{" "}
            <a className="underline decoration-line underline-offset-4" href={`/b/${e.maker.login}`}>
              {item.maker}
            </a>
          </p>
        </div>
        <a href={`/p/${slug}`} className="group block w-full max-w-[340px]">
          <Thumb tier={item.tier ?? "unminted"} seed={e.slug} name={e.name} maker={item.maker} amount={item.figure.amount} label={item.figure.label} />
          <span className="mt-3 block text-[14px] text-ink-2 group-hover:text-ink">
            {item.tier ? `${TIER_NAME[item.tier]} card` : "Card, not verified"}. See every receipt.
          </span>
        </a>
      </section>

      {sections.map((s) => (
        <section key={s.title} className="mt-16 border-t border-line pt-8">
          <h2 className="font-display text-[26px] leading-tight sm:text-[30px]">{s.title}</h2>
          <dl className="mt-5">
            {s.rows.map((r) => (
              <div key={r.label} className="grid gap-1 border-b border-line py-4 sm:grid-cols-[220px_minmax(0,1fr)_240px] sm:gap-6">
                <dt className="text-[14px] text-ink-2">{r.label}</dt>
                <dd className="min-w-0">
                  {r.code ? (
                    <code className="inline-block max-w-full overflow-x-auto rounded-[6px] bg-line px-2.5 py-1.5 font-mono text-[14px] whitespace-nowrap select-all">{r.value}</code>
                  ) : r.href ? (
                    <a href={r.href} className="font-display text-[18px] break-words underline decoration-line underline-offset-4 [font-variant-numeric:lining-nums]">
                      {r.value}
                    </a>
                  ) : (
                    <span className="font-display text-[18px] [font-variant-numeric:lining-nums_tabular-nums]">{r.value}</span>
                  )}
                  {r.note && <span className="mt-1 block text-[13px] leading-relaxed text-ink-2">{r.note}</span>}
                </dd>
                <dd className="min-w-0 text-[13px] text-ink-2 sm:text-right">
                  <a href={r.source.url} className="underline decoration-line underline-offset-4">
                    {host(r.source.url)}
                  </a>
                  , read {r.source.read}
                </dd>
              </div>
            ))}
          </dl>
        </section>
      ))}

      {reached.length > 0 && (
        <section className="mt-16 border-t border-line pt-8">
          <h2 className="font-display text-[26px] leading-tight sm:text-[30px]">Milestones</h2>
          <ul className="mt-5">
            {reached.map(([id, r]) => (
              <li key={id} className="border-b border-line">
                <a href={`/m/${slug}/${id}`} className="grid gap-1 py-4 sm:grid-cols-[220px_minmax(0,1fr)] sm:gap-6">
                  <span className="font-display text-[18px] underline decoration-line underline-offset-4">{MILESTONES[id].title}</span>
                  <span className="text-[14px] text-ink-2">
                    {MILESTONES[id].line}. {reachedLabel(r)}.
                  </span>
                </a>
              </li>
            ))}
          </ul>
        </section>
      )}

      <p className="mt-12 flex flex-wrap gap-x-6 gap-y-2 text-[14px] text-ink-2">
        <a className="underline decoration-line underline-offset-4" href={`/p/${slug}`}>
          The card and its receipts
        </a>
        <a className="underline decoration-line underline-offset-4" href={`/app/${slug}/md`}>
          Plain-text version
        </a>
        <a className="underline decoration-line underline-offset-4" href={claimUrl(e.slug)}>
          Builder? Claim or remove this page
        </a>
      </p>
    </main>
  );
}
