import type { Metadata } from "next";
import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import Card from "@/components/Card";
import SiteHeader from "@/app/auth/SiteHeader";
import { setRemoved } from "@/app/auth/claim/[slug]/actions";
import BountyLink from "@/app/auth/claim/[slug]/BountyLink";
import MarketValue from "@/app/auth/claim/[slug]/MarketValue";
import { marketValueAvailable } from "@/lib/revenue.server";
import { btn, link, primary } from "@/app/ideas/ui";
import { loadCard, today } from "@/lib/cards.server";
import { isRemoved } from "@/lib/claims";
import { claimUrl, proofCard } from "@/lib/proof";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { supabaseConfigured, supabaseServer } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Claim a card | Deployership", robots: { index: false } };

type Props = { params: Promise<{ slug: string }> };

export default async function ClaimPage({ params }: Props) {
  const { slug } = await params;
  const e = loadCard(slug);
  if (!e) notFound();
  const { data, tier } = proofCard(e, today());
  const result = (await cookies()).get("claim_result")?.value;

  let user = null;
  let mine: { github_login: string; permission: string; checked_at: string; removed_at: string | null } | null = null;
  let taken = false;
  if (supabaseConfigured()) {
    const db = await supabaseServer();
    user = (await db.auth.getUser()).data.user;
    if (user) mine = (await db.from("claims").select("github_login, permission, checked_at, removed_at").eq("slug", slug).maybeSingle()).data;
    // Only whether someone else holds the claim, never who.
    if (!mine) taken = Boolean((await supabaseAdmin().from("claims").select("slug").eq("slug", slug).not("user_id", "is", null).maybeSingle()).data);
  }

  // A removed card shows only to the builder who removed it.
  if (!mine && (await isRemoved(slug)))
    return (
      <main className="mx-auto max-w-[1180px] px-4 pb-24 sm:px-8">
        <SiteHeader />
        <p className="mx-auto max-w-[420px] pt-24 text-[16px] text-ink-2">This card was removed by its builder.</p>
      </main>
    );

  return (
    <main className="mx-auto max-w-[1180px] px-4 pb-24 sm:px-8">
      <SiteHeader />
      <section className="grid items-start gap-12 pt-6 md:grid-cols-[minmax(0,1fr)_minmax(0,520px)] md:pt-14">
        <div className="md:order-2">
          <Card data={data} tier={tier ?? "unminted"} />
        </div>
        <div className="max-w-[52ch]">
          <h1 className="font-display text-[40px] leading-[1.05] sm:text-[52px]">{mine ? `Your card: ${e.name}` : `Claim ${e.name}`}</h1>

          {result && (
            <p role={result === "ok" ? "status" : "alert"} className="mt-6 rounded-2xl border border-line p-4 text-[15px] leading-relaxed">
              {result === "ok" ? "Claimed. GitHub confirmed you can administer the repo." : result}
            </p>
          )}

          {mine ? (
            <>
              <p className="mt-4 text-[16px] leading-relaxed text-ink-2">
                Claimed as @{mine.github_login}, {mine.permission === "owner" ? "the owner" : "an admin"} of {e.repo}, checked {mine.checked_at.slice(0, 10)}.
              </p>
              <div className="mt-8 rounded-2xl border border-line p-5 text-[14px] leading-relaxed">
                <p className="text-[15px] text-ink">{mine.removed_at ? `Removed on ${mine.removed_at.slice(0, 10)}.` : "The card is public."}</p>
                <p className="mt-1 text-ink-2">
                  {mine.removed_at
                    ? "Its page, plain-text page, badge and share image answer “removed” everywhere."
                    : "Removing hides its page, plain-text page, badge and share image at once."}
                </p>
                <form action={setRemoved.bind(null, slug, !mine.removed_at)} className="mt-4">
                  <button type="submit" className={mine.removed_at ? btn : primary}>
                    {mine.removed_at ? "Restore the card" : "Remove the card"}
                  </button>
                </form>
              </div>
              {/* Market value ships after launch (DECISIONS.md #30): it shows only once REVENUE_KEY_SECRET is set. */}
              {!mine.removed_at && <><BountyLink card={e} />{marketValueAvailable() && <MarketValue slug={slug} />}</>}
            </>
          ) : taken ? (
            <p className="mt-4 text-[16px] leading-relaxed text-ink-2">Another account already claimed this card.</p>
          ) : (
            <>
              <p className="mt-4 text-[16px] leading-relaxed text-ink-2">
                Sign in with GitHub as the owner of {e.repo}, or an admin on it. GitHub confirms it; nothing else is needed.
              </p>
              <form action="/auth/github" method="post" className="mt-8">
                <input type="hidden" name="claim" value={slug} />
                <input type="hidden" name="next" value={`/auth/claim/${slug}`} />
                <button type="submit" className={primary}>
                  {user ? "Confirm with GitHub" : "Sign in with GitHub"}
                </button>
              </form>
            </>
          )}

          <p className="mt-10 text-[14px] leading-relaxed text-ink-2">
            Rather not sign in, or something looks wrong?{" "}
            <a href={claimUrl(slug)} className={link}>
              Open a GitHub issue
            </a>{" "}
            and it is handled by hand.
          </p>
        </div>
      </section>
    </main>
  );
}
