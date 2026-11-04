import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cache } from "react";
import Card from "@/components/Card";
import SiteHeader from "@/app/auth/SiteHeader";
import CopyButton, { ShareOnX } from "@/app/ideas/CopyButton";
import { btn, link, primary } from "@/app/ideas/ui";
import { bountyMilestones } from "@/lib/bounty";
import { loadCard } from "@/lib/cards.server";
import { dollars, MIN_MACS, readOn, wantedCard } from "@/lib/wanted";
import { bountyLinks, INDEX, readWanted, WANTED } from "@/lib/wanted.server";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ token: string }> };

// One board read per request, shared by the metadata and the page. Below 10 Macs or with no price, there is no card.
const load = cache(async (token: string) => {
  const wanted = await readWanted();
  const w = wanted?.cards.find((c) => c.token === decodeURIComponent(token));
  return w ? { w, card: wantedCard(w, new Date().toISOString().slice(0, 10)) } : null;
});

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { token } = await params;
  const found = await load(token);
  if (!found) return { title: "Wanted | Deployership" };
  const { w, card } = found;
  const title = `Wanted: ${w.name}`;
  const description = `Seen on ${w.macs} of ${w.of} opted-in scanned Macs. ${card.figure.amount} estimated spend, year one. Every number links to its source.`;
  const image = { url: `/wanted/${w.token}/og`, width: 1200, height: 630, alt: `Wanted card: ${w.name}` };
  return { title: `${title} | Deployership`, description, openGraph: { title, description, images: [image] }, twitter: { card: "summary_large_image", title, description, images: [image] } };
}

const n = (x: number) => x.toLocaleString("en-US");

export default async function WantedPage({ params }: Props) {
  const { token } = await params;
  const found = await load(token);
  if (!found) notFound();
  const { w, card } = found;
  const linked = bountyMilestones((await bountyLinks()).filter((l) => l.wanted_token === w.token), loadCard, WANTED, INDEX).map((m) => loadCard(m.slug)!);
  const tweet = `${w.name} runs on ${w.macs} of ${w.of} opted-in Macs on the Deployership Wanted board: ${card.figure.amount} estimated spend a year.`;

  return (
    <main className="mx-auto max-w-[1180px] px-4 pb-24 sm:px-8">
      <SiteHeader>
        <Link href="/wanted" className="underline decoration-line underline-offset-4">
          All Wanted cards
        </Link>
      </SiteHeader>

      <section className="grid items-center gap-12 pt-6 md:grid-cols-[minmax(0,1fr)_minmax(0,600px)] md:pt-14">
        <div className="md:order-2">
          <Card data={card} tier="unminted" />
        </div>
        <div>
          <p className="text-[14px] text-ink-2">Wanted card, observed in scans</p>
          <h1 className="mt-1 font-display text-[44px] leading-[1.05] [overflow-wrap:anywhere] sm:text-[56px]">{w.name}</h1>
          <p className="mt-3 max-w-[40ch] text-[17px] leading-relaxed text-ink-2">
            Seen on {n(w.macs)} of {n(w.of)} opted-in scanned Macs, at {dollars(Math.round(w.price.year_one_usd * 100), true)} a year each.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <ShareOnX path={`/wanted/${w.token}`} text={tweet} />
            <CopyButton path={`/wanted/${w.token}`} label="Copy link" />
            <a className={btn} href={`/wanted/${w.token}/og`} download={`wanted-${w.token}.png`}>
              Download PNG
            </a>
          </div>
        </div>
      </section>

      <div className="mt-20 grid gap-14 border-t border-line pt-10">
        <Part title="The estimate">
          <p className="font-display text-[44px] leading-none [font-variant-numeric:lining-nums_tabular-nums]">{dollars(w.spendCents, true)}</p>
          <p className="mt-2 text-[15px] text-ink-2">
            {n(w.macs)} Macs × {dollars(Math.round(w.price.year_one_usd * 100), true)}, the year-one list price of {w.price.alternative}.
          </p>
          <ul className="mt-5 grid max-w-[60ch] list-disc gap-1.5 pl-5 text-[15px] leading-relaxed text-ink-2">
            <li>A Mac running the app counts as one paid plan at list price. Trials, work licenses, family plans, discounts and tax are not seen.</li>
            <li>Opted-in Macs are people who chose to add a scan. They are not a sample of all Macs.</li>
            <li>
              Counts move in batches of {MIN_MACS}, and a card shows only at {MIN_MACS} Macs or more, so no one Mac stands out.
            </li>
            <li>It estimates spend on this app. It is not a call to build anything.</li>
          </ul>
        </Part>

        <Part title="Proof">
          <p className="text-[14px] text-ink-2">Every line on the card, with its source and when it was read.</p>
          <ul className="mt-5 grid gap-4">
            {card.receipts.map((r) => (
              <li key={r.what} className="grid gap-1 border-b border-line pb-4 sm:grid-cols-[180px_120px_minmax(0,1fr)] sm:gap-6">
                <span className="text-[15px]">{r.what}</span>
                <span className="font-display text-[17px] [font-variant-numeric:lining-nums_tabular-nums]">{r.value}</span>
                <span className="min-w-0 text-[13px] text-ink-2">
                  {r.url ? (
                    <a href={r.url} className={`${link} break-all`}>
                      {r.source}
                    </a>
                  ) : (
                    r.source
                  )}
                  <br />
                  {r.field}, read {readOn(r.fetched)}
                </span>
              </li>
            ))}
          </ul>
        </Part>

        <Part title="Built in the open">
          {linked.length ? (
            <>
              <p className="max-w-[60ch] text-[15px] leading-relaxed text-ink-2">
                Open-source cards whose builders linked them to this Wanted card. Each link is the builder&apos;s own; Deployership doesn&apos;t judge whether an app does the same job.
              </p>
              <ul className="mt-5 border-b border-line">
                {linked.map((e) => (
                  <li key={e.slug} className="border-t border-line py-4">
                    <Link href={`/p/${e.slug}`} className={`${link} font-display text-[22px]`}>
                      {e.name}
                    </Link>
                    <p className="mt-1 text-[14px] text-ink-2">
                      {`${e.repo}, ${e.facts.license.value} license. Bounty claimed.`}
                    </p>
                  </li>
                ))}
              </ul>
            </>
          ) : (
            <p className="max-w-[60ch] text-[15px] leading-relaxed text-ink-2">
              No builder has linked a card yet. A builder with a claimed, open-source card can link it from the card&apos;s claim page, and the card earns a Bounty claimed milestone.
            </p>
          )}
          <p className="mt-4 max-w-[60ch] text-[13px] leading-relaxed text-ink-2">Bounty claimed is a milestone on the card. No money is involved in any form.</p>
        </Part>

        <Part title="Your Mac">
          <p className="max-w-[60ch] text-[15px] leading-relaxed text-ink-2">
            Paste a scan on the Your Mac page, then check the Wanted option. Only the paid apps the board counts leave your browser.
          </p>
          <Link href="/mac" className={`${primary} mt-5 inline-block`}>
            Scan your Mac
          </Link>
        </Part>
      </div>
    </main>
  );
}

function Part({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="grid gap-4 md:grid-cols-[220px_minmax(0,1fr)] md:gap-10">
      <h2 className="font-display text-[28px] leading-tight">{title}</h2>
      <div className="min-w-0">{children}</div>
    </section>
  );
}
