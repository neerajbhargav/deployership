import type { Metadata } from "next";
import Link from "next/link";
import Card from "@/components/Card";
import { daysInProgress, decodeShare, STAGE_LABEL, unshippedCard } from "@/lib/unshipped";

type Props = { searchParams: Promise<{ c?: string; d?: string }> };

// The card's own date, when it is a real day between the project's start and today. Otherwise no day count is shown.
const shareDate = (d: string | undefined, since: string) =>
  d && /^\d{4}-\d{2}-\d{2}$/.test(d) && d >= since && d <= new Date().toISOString().slice(0, 10) ? d : "";

export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const { c = "", d } = await searchParams;
  const s = decodeShare(c);
  if (!s) return { title: "Unshipped card | Deployership" };
  const day = shareDate(d, s.firstMentioned);
  const title = `${s.title ?? "An unshipped project"}${day ? `, day ${daysInProgress(s.firstMentioned, day)}` : ""}`;
  const description = `${STAGE_LABEL[s.stage]}. Not shipped yet. What are you working on?`;
  const image = { url: `/u/og?c=${c}${day ? `&d=${day}` : ""}`, width: 1200, height: 630, alt: `Unshipped card: ${title}` };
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
      {s ? (
        <section className="mx-auto flex max-w-[660px] flex-col items-center pt-10 sm:pt-20">
          <Card data={unshippedCard(s, { source: "Shared card", date: shareDate(d, s.firstMentioned) })} tier="unminted" />
          <h1 className="mt-14 font-display text-[34px] leading-tight sm:text-[42px]">What are you working on?</h1>
          <p className="mt-3 max-w-[42ch] text-center text-[15px] leading-relaxed text-ink-2">
            Find the projects in your AI chats with one prompt and one paste, and make a card for one. Your reply stays in your browser; a link shares only what you choose. When it ships, it becomes a Deployership card.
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
