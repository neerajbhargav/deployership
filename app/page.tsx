import Link from "next/link";
import Card, { MotionPermission, type Tier } from "@/components/Card";
import { handy, stats, unshipped } from "@/lib/fixtures";

// Tier rules, verbatim in substance from docs/CARD-SYSTEM.md.
const FINISHES: { tier: Tier; name: string; rule: string }[] = [
  { tier: "common", name: "Common", rule: "Verified live: a release or App Store version exists and the homepage responds, checked in the last 7 days." },
  { tier: "foil", name: "Foil", rule: "First release 180 or more days ago, and a release in the last 90 days." },
  { tier: "holo", name: "Holo", rule: "Foil, plus 10,000 Homebrew installs in 12 months or 1,000,000 release downloads." },
  { tier: "gold", name: "Gold", rule: "Holo, plus releases in 10 or more of the last 12 months." },
  { tier: "secret", name: "Secret rare", rule: "Gold, an open-source license, and 50,000 installs in 12 months or a staff pick. About 2 to 3% of cards." },
];

export default function Page() {
  return (
    <main className="mx-auto max-w-[1180px] px-4 pb-24 sm:px-8">
      <header className="flex items-baseline justify-between py-6 text-ink-2">
        <span className="font-display text-[19px] text-ink">Deployership</span>
        <Link href="/unshipped" className="text-[13px] underline decoration-line underline-offset-4">
          Make your Unshipped card
        </Link>
      </header>

      <section className="mx-auto flex max-w-[660px] flex-col items-center pt-10 pb-24 sm:pt-20">
        <Card data={handy} tier="holo" />
        <MotionPermission />
        <p className="mt-6 max-w-[34ch] text-center text-[15px] leading-relaxed text-ink-2">
          Handy, by CJ Pais. Every number on the front has a receipt on the back.
        </p>
      </section>

      <section className="border-t border-line pt-14">
        <h2 className="font-display text-[34px] leading-tight sm:text-[42px]">Finishes</h2>
        <p className="mt-3 max-w-[56ch] text-[15px] leading-relaxed text-ink-2">
          The evidence sets the finish. Nobody picks their own. All five are shown on Handy&apos;s card for comparison;
          its real finish comes from the evidence pipeline.
        </p>
        <ol className="mt-12 grid gap-16 sm:gap-20">
          {FINISHES.map((f) => (
            <li key={f.tier} className="grid items-center gap-6 md:grid-cols-[minmax(0,480px)_1fr] md:gap-14">
              <Card data={handy} tier={f.tier} />
              <div className="md:pb-10">
                <h3 className="font-display text-[26px]">{f.name}</h3>
                <p className="mt-2 max-w-[44ch] text-[15px] leading-relaxed text-ink-2">{f.rule}</p>
              </div>
            </li>
          ))}
        </ol>
      </section>

      <section className="mt-24 grid gap-16 border-t border-line pt-14 md:grid-cols-2 md:gap-12">
        <div>
          <Card data={stats} tier="holo" />
          <h3 className="mt-6 font-display text-[26px]">No dollar figure yet</h3>
          <p className="mt-2 max-w-[44ch] text-[15px] leading-relaxed text-ink-2">
            Stats has no paid-alternative price or rebuild run on record, so the band prints its strongest proof
            instead. Nothing is guessed.
          </p>
        </div>
        <div>
          <Card data={unshipped} tier="unminted" />
          <h3 className="mt-6 font-display text-[26px]">Unminted</h3>
          <p className="mt-2 max-w-[44ch] text-[15px] leading-relaxed text-ink-2">
            Ideas sit on matte, unminted stock and carry no dollar figure. Shipping mints the card in metal.
          </p>
        </div>
      </section>

      <footer className="mt-24 border-t border-line pt-6 text-[13px] leading-relaxed text-ink-2">
        Fixture numbers come from Homebrew analytics and the GitHub API, fetched 2026-10-31. Handy&apos;s rebuild cost is
        an illustrative estimate until the CI run replaces it.
      </footer>
    </main>
  );
}
