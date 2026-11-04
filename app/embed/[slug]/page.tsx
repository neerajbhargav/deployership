// /embed/<slug>: the card alone, for an <iframe> on any site. The only route other sites may frame (next.config.ts).
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Card from "@/components/Card";
import { cardSlugs, loadCard, today } from "@/lib/cards.server";
import { proofCard } from "@/lib/proof";
import EmbedCode from "./EmbedCode";

type Props = { params: Promise<{ slug: string }> };

export const dynamicParams = false;
export const generateStaticParams = () => cardSlugs().map((slug) => ({ slug }));

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const e = loadCard((await params).slug);
  return e ? { title: `${e.name} on Deployership`, robots: { index: false } } : {};
}

// Transparent and in the UA's light scheme, so the frame shows the host page behind the card. Text is a mid grey that reads on
// light and dark hosts alike.
// EmbedCode gives the page its own background back when it is opened directly.
const css = `
html, body { background: transparent; color-scheme: normal; }
.embed-card { width: min(100%, calc((100vh - 76px) * 1.5858)); }
.embed-caption, .embed-card .dc-button { color: #8a8b8e; }
html[data-top] { background: var(--page); color-scheme: light dark; }
html[data-top] main { padding-top: 56px; }
html[data-top] .embed-card { width: min(100%, 448px); } /* the size the snippet's 480px frame shows */
html[data-top] .embed-caption, html[data-top] .embed-card .dc-button { color: var(--ink-page-2); }
`;

export default async function EmbedPage({ params }: Props) {
  const e = loadCard((await params).slug);
  if (!e) notFound();
  const { data, tier } = proofCard(e, today());
  return (
    <main className="flex min-h-screen flex-col items-center px-4 pt-4 pb-3">
      <style>{css}</style>
      <div className="embed-card">
        <Card data={data} tier={tier ?? "unminted"} />
      </div>
      <a href={`/p/${e.slug}`} target="_blank" rel="noopener" className="embed-caption mt-1 text-[12px] underline decoration-1 underline-offset-4">
        {e.name} on Deployership. Every number links to its source.
      </a>
      <EmbedCode slug={e.slug} name={e.name} />
    </main>
  );
}
