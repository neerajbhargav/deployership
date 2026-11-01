import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import Card from "@/components/Card";
import { TIER_NAME } from "@/lib/evidence";
import { cardSlugs, loadCard, today } from "@/lib/cards.server";
import { proofCard } from "@/lib/proof";

type Props = { params: Promise<{ slug: string }> };

export const dynamicParams = false;
export const generateStaticParams = () => cardSlugs().map((slug) => ({ slug }));

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const e = loadCard((await params).slug);
  if (!e) return {};
  const { data, tier } = proofCard(e, today());
  const title = `${e.name} by ${data.maker}`;
  const description = `${tier ? `${TIER_NAME[tier]} card` : "Not verified"}. ${data.figure.amount} ${data.figure.label.toLowerCase()}. Every number links to its source.`;
  return { title: `${title} | Deployership`, description, openGraph: { title, description }, twitter: { card: "summary_large_image", title, description } };
}

export default async function ProofPage({ params }: Props) {
  const e = loadCard((await params).slug);
  if (!e) notFound();
  const { data, tier, reasons } = proofCard(e, today());

  return (
    <main className="mx-auto max-w-[1180px] px-4 pb-24 sm:px-8">
      <header className="flex items-baseline justify-between py-6 text-ink-2">
        <Link href="/" className="font-display text-[19px] text-ink">
          Deployership
        </Link>
      </header>

      <section className="grid items-center gap-12 pt-6 md:grid-cols-[minmax(0,1fr)_minmax(0,600px)] md:pt-14">
        <div className="md:order-2">
          <Card data={data} tier={tier ?? "unminted"} />
        </div>
        <div>
          <p className="text-[14px] text-ink-2">{tier ? `${TIER_NAME[tier]} card` : "Not verified"}</p>
          <h1 className="mt-1 font-display text-[44px] leading-[1.05] sm:text-[56px]">{e.name}</h1>
          <p className="mt-3 text-[15px] text-ink-2">
            by {data.maker},{" "}
            <a className="underline decoration-line underline-offset-4" href={`https://github.com/${e.repo}`}>
              {e.repo}
            </a>
          </p>
          {data.line && <p className="mt-1 text-[15px] text-ink-2">{data.line}</p>}

          <h2 className="mt-8 font-display text-[22px]">What this card verifies</h2>
          {reasons.length ? (
            <ul className="mt-2 grid list-disc gap-1 pl-5 text-[15px] leading-relaxed text-ink-2">
              {reasons.map((r) => (
                <li key={r}>{r}</li>
              ))}
            </ul>
          ) : (
            <p className="mt-2 max-w-[48ch] text-[15px] leading-relaxed text-ink-2">
              Nothing yet: the homepage did not answer, or there is no release on record.
            </p>
          )}
          <a href={data.claimUrl} className="mt-6 inline-block text-[14px] underline decoration-line underline-offset-4">
            Builder? Claim or remove this card
          </a>
        </div>
      </section>

      <section className="mt-20 border-t border-line pt-10">
        <h2 className="font-display text-[28px]">Receipts</h2>
        <p className="mt-2 text-[14px] text-ink-2">Every number on the card, with the exact source it came from and when it was read.</p>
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
        <p className="mt-6 text-[13px] text-ink-2">
          Evidence fetched {e.fetched_at.replace("T", " ").replace("Z", " UTC")}.{" "}
          <a className="underline decoration-line underline-offset-4" href={`/p/${e.slug}.md`}>
            Plain-text version
          </a>
          . README badge: <code className="font-mono">{`[![Deployership](/badge/${e.slug}.svg)](/p/${e.slug})`}</code>
        </p>
      </section>
    </main>
  );
}
