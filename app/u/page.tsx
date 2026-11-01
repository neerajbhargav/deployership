import type { Metadata } from "next";
import Link from "next/link";
import Card from "@/components/Card";
import { BUILDERS, decodeShare, unshippedCard } from "@/lib/unshipped";

type Props = { searchParams: Promise<{ c?: string; d?: string }> };

const shareDate = (d?: string) => (d && /^\d{4}-\d{2}-\d{2}$/.test(d) ? d : "");

export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const { c = "" } = await searchParams;
  const s = decodeShare(c);
  if (!s) return { title: "Unshipped card | Deployership" };
  const title = `${s.ideas} ideas, ${s.gotCode} got code, ${s.live} live`;
  const description = `${BUILDERS[s.builder].name}. What's in yours?`;
  const image = { url: `/u/og?c=${c}`, width: 1200, height: 630, alt: `Unshipped card: ${title}` };
  return {
    title: `${title} | Unshipped`,
    description,
    openGraph: { title, description, images: [image] },
    twitter: { card: "summary_large_image", title, description, images: [image] },
  };
}

export default async function SharedCard({ searchParams }: Props) {
  const { c = "", d } = await searchParams;
  const s = decodeShare(c);
  return (
    <main className="mx-auto max-w-[1180px] px-4 pb-24 sm:px-8">
      <header className="flex items-baseline justify-between py-6 text-ink-2">
        <Link href="/unshipped" className="font-display text-[19px] text-ink">
          Deployership
        </Link>
      </header>
      {s ? (
        <section className="mx-auto flex max-w-[660px] flex-col items-center pt-10 sm:pt-20">
          <Card data={unshippedCard(s, { hideTitles: s.comeback?.title === null, source: "Shared card", date: shareDate(d) })} tier="unminted" />
          <h1 className="mt-14 font-display text-[34px] leading-tight sm:text-[42px]">What&apos;s in yours?</h1>
          <p className="mt-3 max-w-[40ch] text-center text-[15px] leading-relaxed text-ink-2">
            Count the ideas in your AI chats with one prompt and one paste. Your reply stays in your browser; a link shares only what you choose.
          </p>
          <Link href="/unshipped" className="mt-6 rounded-full bg-ink px-6 py-3 text-[15px] text-page">
            Make your Unshipped card
          </Link>
        </section>
      ) : (
        <section className="mx-auto max-w-[540px] pt-20 text-center">
          <h1 className="font-display text-[34px] leading-tight">This card link doesn&apos;t work</h1>
          <p className="mt-3 text-[15px] leading-relaxed text-ink-2">It is incomplete or was changed after it was shared.</p>
          <Link href="/unshipped" className="mt-6 inline-block rounded-full bg-ink px-6 py-3 text-[15px] text-page">
            Make your Unshipped card
          </Link>
        </section>
      )}
    </main>
  );
}
