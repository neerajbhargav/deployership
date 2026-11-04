// Bounty claimed, on the claimant's own claim page (docs/WANTED-RULES.md rule 7). A milestone, never money.
import { cookies } from "next/headers";
import Link from "next/link";
import { linkBounty, unlinkBounty } from "@/app/auth/claim/[slug]/wanted-actions";
import { btn, field, link, primary } from "@/app/ideas/ui";
import { OSI, type CardEvidence } from "@/lib/proof";
import { supabaseServer } from "@/lib/supabase/server";
import { readOn } from "@/lib/wanted";
import { appName, readWanted } from "@/lib/wanted.server";

export default async function BountyLink({ card }: { card: CardEvidence }) {
  const slug = card.slug;
  const said = (await cookies()).get("claim_bounty")?.value;
  const license = card.facts.license.value;
  const open = OSI.test(license ?? "");
  const { data: mine } = await (await supabaseServer()).from("bounty_links").select("wanted_token, linked_at").eq("slug", slug).maybeSingle();
  const board = open && !mine ? await readWanted() : null;

  return (
    <section className="mt-8 rounded-2xl border border-line p-5 text-[14px] leading-relaxed">
      <h2 className="font-display text-[22px] leading-snug text-ink">Bounty claimed</h2>
      {said && (
        <p role="status" className="mt-2 text-ink">
          {said}
        </p>
      )}
      {mine ? (
        <>
          <p className="mt-2 text-ink-2">
            Linked to the Wanted card for{" "}
            <Link href={`/wanted/${mine.wanted_token}`} className={link}>
              {appName(mine.wanted_token)}
            </Link>{" "}
            on {readOn(mine.linked_at)}. {open ? "Your card shows a Bounty claimed milestone." : `The milestone needs an OSI license; the card now shows ${license ?? "none"}.`}
          </p>
          <form action={unlinkBounty.bind(null, slug)} className="mt-4">
            <button type="submit" className={btn}>
              Unlink
            </button>
          </form>
        </>
      ) : !open ? (
        <p className="mt-2 text-ink-2">
          Needs an open-source (OSI) license on the card. GitHub shows {license ? `${license}, which is not on the OSI list we check` : "no license"} for {card.repo}.
        </p>
      ) : board?.cards.length ? (
        <form action={linkBounty.bind(null, slug)} className="mt-3 grid gap-3">
          <p className="text-ink-2">If {card.name} does the job of a paid app on the Wanted board, link it. The Wanted card lists your card as linked by you.</p>
          <label className="grid gap-1.5 text-ink-2">
            Wanted card
            <select name="token" required className={field} defaultValue="">
              <option value="" disabled>
                Choose one
              </option>
              {board.cards.map((c) => (
                <option key={c.token} value={c.token}>
                  {c.name}
                </option>
              ))}
            </select>
          </label>
          <button type="submit" className={`${primary} justify-self-start`}>
            Link my card
          </button>
        </form>
      ) : (
        <p className="mt-2 text-ink-2">
          No Wanted cards yet. One appears on{" "}
          <Link href="/wanted" className={link}>
            the Wanted board
          </Link>{" "}
          once 10 opted-in Macs run the same paid app.
        </p>
      )}
      <p className="mt-4 text-[13px] text-ink-2">A bounty here is a milestone on your card. No money is involved in any form: nothing is paid, held or promised.</p>
    </section>
  );
}
