import Link from "next/link";

export default function NotFound() {
  return (
    <main className="mx-auto flex max-w-[540px] flex-col items-center px-4 pt-16 pb-24 text-center sm:pt-24">
      <div className="lp-stock lp-metal w-[220px]" data-tier="matte" aria-hidden>
        <i className="lp-title" />
        <i className="lp-seal" />
      </div>
      <h1 className="mt-12 font-display text-[38px] leading-tight sm:text-[46px]">No card here</h1>
      <p className="mt-3 max-w-[38ch] text-[15px] leading-relaxed text-ink-2">
        This address has no page. If it was a card, its builder may have asked for it to be removed.
      </p>
      <div className="mt-7 flex flex-wrap justify-center gap-x-6 gap-y-3 text-[15px]">
        <Link href="/" className="rounded-full bg-ink px-5 py-2.5 text-page focus-visible:outline-2 focus-visible:outline-offset-2">
          Go to the front page
        </Link>
        <Link href="/collection" className="self-center underline decoration-line underline-offset-4">
          Browse the collection
        </Link>
      </div>
    </main>
  );
}
