import type { Metadata } from "next";
import Link from "next/link";
import SiteHeader from "@/app/auth/SiteHeader";
import { link, primary } from "@/app/ideas/ui";
import { dollars, MIN_MACS, readOn } from "@/lib/wanted";
import { appName, readWanted, WANTED } from "@/lib/wanted.server";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Wanted | Deployership",
  description: "Paid apps that opted-in Macs run, times their price. Counted from pasted scans, with every price linked to its source.",
};

const n = (x: number) => x.toLocaleString("en-US");

export default async function WantedBoard() {
  const wanted = await readWanted();
  const priced = [...WANTED].map(([token, p]) => ({ token, name: appName(token), p })).sort((a, b) => a.name.localeCompare(b.name));

  return (
    <main className="mx-auto max-w-[920px] px-4 pb-24 sm:px-8">
      <SiteHeader>
        <Link href="/mac" className="underline decoration-line underline-offset-4">
          Scan your Mac
        </Link>
      </SiteHeader>

      <section className="pt-8 pb-14 sm:pt-14">
        <h1 className="font-display text-[44px] leading-[1.05] sm:text-[64px]">Wanted</h1>
        <p className="mt-4 max-w-[48ch] text-[16px] leading-relaxed text-ink-2">
          The paid apps that opted-in Macs run, times each app&apos;s price. Counted from pasted scans only, never from apps picked by hand.
        </p>
      </section>

      {!wanted ? (
        <p role="alert" className="max-w-[60ch] rounded-2xl border border-line p-4 text-[15px] leading-relaxed">
          The board can&apos;t be read right now, so it shows nothing rather than a guess. Try again in a minute.
        </p>
      ) : wanted.cards.length ? (
        <section aria-label="Wanted cards">
          <p className="text-[14px] text-ink-2">
            From {n(wanted.board.macs)} opted-in scanned Macs. Estimated spend, year one: Macs × the app&apos;s list price.
          </p>
          <ol className="mt-4 border-b border-line">
            {wanted.cards.map((c) => (
              <li key={c.token} className="border-t border-line">
                <Link href={`/wanted/${c.token}`} className="group grid grid-cols-[minmax(0,1fr)_auto] items-baseline gap-x-6 gap-y-1 py-5 focus-visible:outline-2 focus-visible:outline-offset-4">
                  <span className="font-display text-[26px] leading-tight underline decoration-transparent underline-offset-4 group-hover:decoration-line sm:text-[32px]">
                    {c.name}
                  </span>
                  <span className="text-right font-display text-[26px] leading-tight [font-variant-numeric:lining-nums_tabular-nums] sm:text-[32px]">{dollars(c.spendCents)}</span>
                  <span className="text-[14px] text-ink-2">
                    Seen on {n(c.macs)} of {n(c.of)} Macs
                  </span>
                  <span className="text-right text-[14px] text-ink-2 [font-variant-numeric:tabular-nums]">
                    {n(c.macs)} × {dollars(Math.round(c.price.year_one_usd * 100), true)}
                  </span>
                </Link>
              </li>
            ))}
          </ol>
        </section>
      ) : (
        <section className="max-w-[60ch] rounded-2xl border border-line p-6">
          <h2 className="font-display text-[28px] leading-tight">No Wanted cards yet</h2>
          <p className="mt-3 text-[15px] leading-relaxed text-ink-2">
            A card appears once {MIN_MACS} opted-in, scanned Macs run the same paid app. {wanted.board.macs ? `${n(wanted.board.macs)} Macs are counted so far.` : "No Macs are counted yet."}
          </p>
          <Link href="/mac" className={`${primary} mt-6 inline-block`}>
            Scan your Mac
          </Link>
        </section>
      )}

      <section className="mt-20 grid gap-4 md:grid-cols-[220px_minmax(0,1fr)] md:gap-10">
        <h2 className="font-display text-[28px] leading-tight">Apps it counts</h2>
        <div className="min-w-0">
          <p className="max-w-[60ch] text-[15px] leading-relaxed text-ink-2">
            Only paid apps with an official price and no free plan. Each price is the cheapest plan for one person, for a year, at list price, read from the
            vendor&apos;s own page.
          </p>
          <ul className="mt-5 border-b border-line">
            {priced.map(({ token, name, p }) => (
              <li key={token} className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-6 gap-y-1 border-t border-line py-4">
                <span className="text-[16px]">{name}</span>
                <span className="font-display text-[19px] [font-variant-numeric:lining-nums_tabular-nums]">{dollars(Math.round(p.year_one_usd * 100), true)}</span>
                <span className="col-span-2 text-[13px] leading-relaxed text-ink-2">
                  {p.basis}.{" "}
                  <a href={p.price_url} className={link}>
                    Price page
                  </a>
                  , read {readOn(p.fetched_at)}.
                </span>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="mt-16 grid gap-4 md:grid-cols-[220px_minmax(0,1fr)] md:gap-10">
        <h2 className="font-display text-[28px] leading-tight">How it counts</h2>
        <ul className="grid max-w-[60ch] list-disc gap-2 pl-5 text-[15px] leading-relaxed text-ink-2">
          <li>
            You choose to add your Mac. Only the paid apps on this page leave your browser, never the paste. See or remove yours on{" "}
            <Link href="/wanted/mine" className={link}>
              your list
            </Link>
            .
          </li>
          <li>One list per signed-in account. A new scan replaces the last one, so each Mac counts once.</li>
          <li>
            An app shows at {MIN_MACS} Macs. Counts move in batches of {MIN_MACS}, so no one Mac stands out.
          </li>
          <li>A running app is not a purchase. Trials, work licenses, discounts and tax are not seen.</li>
          <li>The board estimates spend on each app. It is not a call to build anything.</li>
        </ul>
      </section>
    </main>
  );
}
