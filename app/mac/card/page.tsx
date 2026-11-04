import type { Metadata } from "next";
import Link from "next/link";
import Card from "@/components/Card";
import indexJson from "@/data/cask-index.json";
import pricesJson from "@/data/prices.json";
import type { CaskIndex } from "@/lib/match";
import { decodeMacShare, encodeMacShare, macCard, sponsorLabel, thankList, type Prices } from "@/lib/mac";
import "../mac.css";

const index = indexJson as unknown as CaskIndex;
const prices = pricesJson as Prices;

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

async function read(searchParams: Props["searchParams"]) {
  const q = new URLSearchParams();
  for (const [k, v] of Object.entries(await searchParams)) for (const x of [v ?? []].flat()) q.append(k, x);
  return decodeMacShare(q, index);
}

export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const shared = await read(searchParams);
  if (!shared) return { title: "Your Mac card | Deployership" };
  const s = shared.summary;
  const title = `${s.apps} apps, ${s.openSource} open source of ${s.checked} checked, ${s.indie} indie builders`;
  const description = "The apps on one Mac and the indie builders who made them. What's on yours?";
  const image = { url: `/mac/og?${encodeMacShare(s, shared.date)}`, width: 1200, height: 630, alt: `Your Mac card: ${title}` };
  return {
    title: `${title} | Your Mac`,
    description,
    openGraph: { title, description, images: [image] },
    twitter: { card: "summary_large_image", title, description, images: [image] },
  };
}

const button = "rounded-full border border-line px-4 py-2 text-[14px] text-ink transition-colors hover:border-ink-2";

export default async function SharedMacCard({ searchParams }: Props) {
  const shared = await read(searchParams);
  const builders = shared ? thankList(shared.summary.shown, index) : [];
  const others = shared ? shared.summary.shown.filter((t) => !builders.some((b) => b.apps.some((a) => a.token === t))) : [];
  const name = (t: string) => index.casks.find((c) => c.token === t)?.name ?? t;
  return (
    <main className="mx-auto max-w-[1180px] px-4 pb-24 sm:px-8">
      {shared ? (
        <section className="mx-auto flex max-w-[660px] flex-col items-center pt-10 sm:pt-20">
          <Card data={macCard(shared.summary, index, prices, shared.date)} tier="common" className="mac-card" />

          {builders.length > 0 && (
            <div className="mt-14 w-full">
              <h2 className="font-display text-[26px]">Built by indie builders</h2>
              <ul className="mt-4 grid gap-px overflow-hidden rounded-2xl border border-line bg-line">
                {builders.map((b) => (
                  <li key={b.login} className="bg-page p-4">
                    <p className="font-display text-[21px] leading-tight">{b.name}</p>
                    <p className="mt-1 text-[14px] text-ink-2">{b.apps.map((a) => a.name).join(", ")}</p>
                    <div className="mt-3 flex flex-wrap gap-2">
                      {b.sponsors.length ? (
                        b.sponsors.map((s) => (
                          <a key={s.url} href={s.url} target="_blank" rel="noreferrer" className={button}>
                            {sponsorLabel(s)}
                          </a>
                        ))
                      ) : (
                        <a href={`https://github.com/${b.repo}`} target="_blank" rel="noreferrer" className={button}>
                          Star on GitHub
                        </a>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
              <p className="mt-3 text-[12px] leading-relaxed text-ink-2">Sponsor links come from each repo&apos;s FUNDING.yml on GitHub and go straight to the builder.</p>
            </div>
          )}
          {others.length > 0 && <p className="mt-6 w-full text-[14px] text-ink-2">Also on this Mac: {others.map(name).join(", ")}.</p>}

          <h1 className="mt-14 font-display text-[34px] leading-tight sm:text-[42px]">What&apos;s on yours?</h1>
          <p className="mt-3 max-w-[40ch] text-center text-[15px] leading-relaxed text-ink-2">
            Pick your apps, or paste one Terminal command. Matching runs in your browser; a link shares only what you choose.
          </p>
          <Link href="/mac" className="mt-6 rounded-full bg-ink px-6 py-3 text-[15px] text-page">
            Make your Mac card
          </Link>
        </section>
      ) : (
        <section className="mx-auto max-w-[540px] pt-20 text-center">
          <h1 className="font-display text-[34px] leading-tight">This card link doesn&apos;t work</h1>
          <p className="mt-3 text-[15px] leading-relaxed text-ink-2">It is incomplete or was changed after it was shared.</p>
          <Link href="/mac" className="mt-6 inline-block rounded-full bg-ink px-6 py-3 text-[15px] text-page">
            Make your Mac card
          </Link>
        </section>
      )}
    </main>
  );
}
