import Link from "next/link";
import Card, { MotionPermission } from "@/components/Card";
import { TIER_NAME, type EarnedTier } from "@/lib/evidence";
import { removedSlugs } from "@/lib/removed";
import { catalog, finderItems, TIER_ORDER } from "./catalog";
import CardFinder from "./CardFinder";
import { FINISHES } from "./methods/finishes";

// Read at build time from data/cards. Every count on this page is computed here, never typed in.
const { cards, counts } = catalog();
const verified = cards.filter((c) => c.tier).length;
const rank = (t: EarnedTier | null) => (t ? TIER_ORDER.indexOf(t) : TIER_ORDER.length);
// The hero, a real Deployership card with its real receipts (DECISIONS.md #44): a Gold card made by a person that carries a
// dollar figure (engraved metal reads best at phone width, and it celebrates a solo builder), then any Gold card by a person,
// else the top card on file.
const byInstalls = (a: (typeof cards)[number], b: (typeof cards)[number]) => (b.e.facts.installs_365d.value ?? 0) - (a.e.facts.installs_365d.value ?? 0);
const pickHero = (shown: typeof cards) => {
  const solo = shown.filter((c) => c.tier === "gold" && c.e.maker.type === "User").sort(byInstalls);
  return solo.find((c) => c.data.figure.currency) ?? solo[0] ?? [...shown].sort((a, b) => rank(a.tier) - rank(b.tier) || byInstalls(a, b))[0];
};
const n = (x: number) => x.toLocaleString("en-US");

type Stage = "idea" | "validated" | "building" | "shipped" | "collection";
const life = (hero: (typeof cards)[number]): { stage: Stage; name: string; text: string; link?: { href: string; label: string } }[] => [
  { stage: "idea", name: "Unshipped", text: "A project you're working on gets a matte Unshipped card. Find yours in your AI chats with one paste.", link: { href: "/unshipped", label: "Make an Unshipped card" } },
  { stage: "validated", name: "Validated", text: "People say they would use it. Counted as interest, never as demand." },
  { stage: "building", name: "Building", text: "Pledge a ship date. On the deadline, the card says shipped or not." },
  { stage: "shipped", name: "Shipped", text: "Verified live from public sources. It mints into a Deployership card in metal.", link: { href: `/p/${hero.e.slug}`, label: `See ${hero.e.name}'s card` } },
  { stage: "collection", name: "Collection", text: "Open-source apps join the public collection, ranked by evidence.", link: { href: "/collection", label: "Browse the collection" } },
];

const DOORS = [
  { href: "/collection", title: "The collection", text: `${n(verified)} verified Mac apps, each with its Deployership card and every receipt.`, cta: "Browse the collection" },
  { href: "/mac", title: "Your Mac", text: "The apps you run, how many are open source, and the indie builders who made them. Matching runs in your browser.", cta: "Make your Mac card" },
  { href: "/unshipped", title: "Working on something?", text: "Find the projects in your AI chats and make an Unshipped card for one. When it ships, it becomes a Deployership card.", cta: "Make an Unshipped card" },
];

function Stock({ stage }: { stage: Stage }) {
  if (stage === "collection")
    return (
      <div className="lp-pile" aria-hidden>
        {(["foil", "gold", "secret"] as const).map((t) => (
          <div key={t} className="lp-stock lp-metal" data-tier={t}>
            <i className="lp-seal" />
          </div>
        ))}
      </div>
    );
  return (
    <div className="lp-stock lp-metal" data-tier={stage === "shipped" ? "foil" : "matte"} data-stage={stage} aria-hidden>
      <i className="lp-title" />
      <i className="lp-mark" />
      <i className="lp-seal" />
    </div>
  );
}

const quiet = "underline decoration-line underline-offset-4 transition-colors hover:decoration-ink-2";

export default async function Home() {
  // A card its builder removed never leads the page; removing one revalidates every page.
  const removed = await removedSlugs();
  const shown = cards.filter((c) => !removed.has(c.e.slug));
  const hero = pickHero(shown);
  const LIFE = life(hero);
  return (
    <main className="mx-auto max-w-[1180px] px-4 pb-16 sm:px-8">
      <section className="grid gap-10 pt-8 pb-20 md:grid-cols-[minmax(0,1fr)_minmax(0,540px)] md:gap-14 md:pt-16 md:pb-28 lg:grid-cols-[minmax(0,1fr)_minmax(0,600px)]">
        <div className="md:pt-8 lg:pt-12">
          <h1 className="font-display text-[46px] leading-[1.02] tracking-[-0.01em] sm:text-[64px] lg:text-[76px]">Every card is earned.</h1>
          <p className="mt-5 max-w-[42ch] text-[16px] leading-relaxed text-ink-2 sm:text-[17px]">
            A Deployership card celebrates the builder behind an app people install. The finish and every number come from public evidence, with the receipts on
            the back.
          </p>
          <div className="mt-7 flex flex-wrap items-center gap-x-6 gap-y-3">
            <Link href="/collection" className="rounded-full bg-ink px-5 py-2.5 text-[15px] text-page focus-visible:outline-2 focus-visible:outline-offset-2">
              Browse the collection
            </Link>
            <Link href="/mac" className={`text-[15px] ${quiet}`}>
              Make your Mac card
            </Link>
          </div>
          <p className="mt-5 text-[14px] text-ink-2">
            Working on something that hasn&apos;t shipped?{" "}
            <Link href="/unshipped" className={quiet}>
              Make an Unshipped card
            </Link>
          </p>

        </div>

        <div className="lp-hero-card">
          <div className="flex flex-col items-center">
            <Card data={hero.data} tier={hero.tier ?? "unminted"} />
            <MotionPermission />
          </div>
          <div className="mt-5 text-[15px] leading-relaxed">
            <p>
              <Link href={`/p/${hero.e.slug}`} className={quiet}>
                {hero.e.name}
              </Link>{" "}
              by {hero.data.maker} {hero.tier ? `is a ${TIER_NAME[hero.tier]} card. The public record shows:` : "is not verified yet."}
            </p>
            {hero.reasons.length > 0 && (
              <ul className="mt-3 text-[14px] text-ink-2">
                {hero.reasons.map((r) => (
                  <li key={r} className="border-t border-line py-2">
                    {r}
                  </li>
                ))}
              </ul>
            )}
            <Link href={`/p/${hero.e.slug}`} className={`mt-2 inline-block text-[14px] ${quiet}`}>
              Every receipt, with its source
            </Link>
          </div>
        </div>
      </section>

      <section className="border-t border-line pt-14 pb-20 md:pb-28">
        <h2 className="font-display text-[34px] leading-tight sm:text-[44px]">From Unshipped to Deployership</h2>
        <p className="mt-3 max-w-[54ch] text-[15px] leading-relaxed text-ink-2">
          One card follows the work. A project in progress sits on matte, unminted stock as an Unshipped card. Shipping mints it in metal as a Deployership card, and the
          evidence sets the finish.
        </p>
        <ol className="mt-10 grid gap-8 md:grid-cols-5 md:gap-6">
          {LIFE.map((s, i) => (
            <li key={s.stage} className="grid grid-cols-[112px_minmax(0,1fr)] items-center gap-5 md:grid-cols-1 md:content-start md:items-start">
              <Stock stage={s.stage} />
              <div>
                <h3 className="flex items-baseline gap-2.5 font-display text-[22px] leading-tight">
                  <span className="text-[16px] text-ink-2">{i + 1}</span>
                  {s.name}
                </h3>
                <p className="mt-1.5 text-[14px] leading-relaxed text-ink-2">{s.text}</p>
                {s.link && (
                  <Link href={s.link.href} className={`mt-2 inline-block text-[14px] ${quiet}`}>
                    {s.link.label}
                  </Link>
                )}
              </div>
            </li>
          ))}
        </ol>
      </section>

      <section className="border-t border-line pt-14 pb-20 md:grid md:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] md:gap-14 md:pb-28">
        <div>
          <h2 className="font-display text-[34px] leading-tight sm:text-[44px]">Five finishes. The evidence picks.</h2>
          <p className="mt-3 max-w-[44ch] text-[15px] leading-relaxed text-ink-2">
            Nobody chooses a finish, and nobody can buy one. Here are the {n(verified)} verified cards on file today.
          </p>
          <Link href="/methods" className={`mt-4 inline-block text-[14px] ${quiet}`}>
            How each finish is computed
          </Link>
        </div>
        <div className="mt-10 md:mt-2">
          <div className="lp-dist" role="img" aria-label={TIER_ORDER.map((t) => `${TIER_NAME[t]} ${counts[t]}`).join(", ")}>
            {[...TIER_ORDER].reverse().map((t) => (
              <span key={t} className="lp-metal" data-tier={t} style={{ flexGrow: counts[t] }} />
            ))}
          </div>
          <ul className="mt-6">
            {FINISHES.map((f) => (
              <li key={f.tier} className="grid grid-cols-[18px_minmax(0,1fr)_auto] items-baseline gap-x-4 border-t border-line py-3.5">
                <span className="lp-chip lp-metal" data-tier={f.tier} aria-hidden />
                <div className="min-w-0">
                  <p className="font-display text-[19px] leading-tight">{f.name}</p>
                  <p className="mt-0.5 text-[14px] leading-snug text-ink-2">{f.short}</p>
                </div>
                <p className="font-display text-[22px] [font-variant-numeric:lining-nums_tabular-nums]">{n(counts[f.tier])}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="border-t border-line pt-14">
        <h2 className="font-display text-[34px] leading-tight sm:text-[44px]">Make yours</h2>
        <ul className="mt-8 grid gap-px overflow-hidden rounded-2xl border border-line bg-line md:grid-cols-2">
          {DOORS.map((d) => (
            <li key={d.href} className="bg-page">
              <Link href={d.href} className="group flex h-full flex-col p-6 focus-visible:outline-2 focus-visible:-outline-offset-2 sm:p-8">
                <span className="font-display text-[26px] leading-tight">{d.title}</span>
                <span className="mt-2 max-w-[44ch] text-[15px] leading-relaxed text-ink-2">{d.text}</span>
                <span className="mt-5 text-[14px] underline decoration-line underline-offset-4 group-hover:decoration-ink-2">{d.cta}</span>
              </Link>
            </li>
          ))}
          <li id="claim" className="scroll-mt-6 bg-page p-6 sm:p-8">
            <h3 className="font-display text-[26px] leading-tight">Built one of these?</h3>
            <p className="mt-2 mb-5 max-w-[44ch] text-[15px] leading-relaxed text-ink-2">Find your app&apos;s card, then claim it or ask for it to be removed.</p>
            <CardFinder items={finderItems(shown)} />
          </li>
        </ul>
      </section>
    </main>
  );
}
