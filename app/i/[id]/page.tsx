import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cache } from "react";
import Card from "@/components/Card";
import SiteHeader from "@/app/auth/SiteHeader";
import { vote, withdrawVote } from "@/app/i/[id]/actions";
import { field, label, link, primary } from "@/app/ideas/ui";
import { BOARD_LABEL, fromCardRow, ideaCard, interestLine, PROVENANCE } from "@/lib/ideas";
import { isDue, pledgeFact } from "@/lib/pledges";
import { resolvePledge } from "@/lib/pledges.server";
import { supabaseConfigured, supabaseServer } from "@/lib/supabase/server";

type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ voted?: string; error?: string }> };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

// One read per request, shared by the metadata and the page. Only a published idea comes back, masked by the database.
const load = cache(async (id: string) => {
  if (!UUID.test(id) || !supabaseConfigured()) return null;
  const { data } = await (await supabaseServer()).rpc("idea_card", { p_id: id });
  return data?.[0] ? fromCardRow(data[0]) : null;
});

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  const idea = await load(id);
  if (!idea) return { title: "Idea | Deployership" };
  const title = idea.title ?? "An unshipped project";
  const description = `${interestLine(idea.interested)}. ${BOARD_LABEL[idea.stage]}.${idea.one_liner ? ` ${idea.one_liner}` : ""}`;
  const image = { url: `/i/${id}/og`, width: 1200, height: 630, alt: `Unshipped card: ${title}` };
  return {
    title: `${title} | Deployership`,
    description,
    openGraph: { title, description, images: [image] },
    twitter: { card: "summary_large_image", title, description, images: [image] },
  };
}

export default async function IdeaPage({ params, searchParams }: Props) {
  const { id } = await params;
  const { voted, error } = await searchParams;
  let idea = await load(id);
  if (!idea) notFound();
  const now = new Date();
  if (idea.pledge && isDue(idea.pledge, now)) idea = { ...idea, pledge: await resolvePledge(id, idea.pledge, now) };

  const db = await supabaseServer();
  const { data: auth } = await db.auth.getUser();
  const user = auth.user;
  const [owned, mine] = user
    ? await Promise.all([
        db.from("ideas").select("id").eq("id", id).maybeSingle(), // RLS: only the owner gets the row
        db.from("votes").select("problem, workaround, will_test, beta_email").eq("idea_id", id).eq("user_id", user.id).maybeSingle(),
      ])
    : [null, null];
  const isOwner = Boolean(owned?.data);
  const myVote = mine?.data ?? null;
  const card = ideaCard(idea, now);

  return (
    <main className="mx-auto max-w-[1180px] px-4 pb-24 sm:px-8">
      <SiteHeader />

      <section className="grid items-center gap-12 pt-6 md:grid-cols-[minmax(0,1fr)_minmax(0,600px)] md:pt-14">
        <div className="md:order-2">
          <Card data={card} tier="unminted" />
        </div>
        <div>
          <p className="text-[14px] text-ink-2">Unshipped card, {PROVENANCE[idea.provenance].toLowerCase()}</p>
          <h1 className="mt-1 font-display text-[44px] leading-[1.05] [overflow-wrap:anywhere] sm:text-[56px]">{idea.title ?? "Unshipped project"}</h1>
          {!idea.title && <p className="mt-3 text-[15px] text-ink-2">The owner hid the title.</p>}
          {idea.one_liner && <p className="mt-3 max-w-[44ch] text-[17px] leading-relaxed text-ink-2">{idea.one_liner}</p>}
          <div className="mt-8">
            {isOwner ? (
              <Link href={`/ideas/${id}`} className={`${primary} inline-block`}>
                Edit your idea
              </Link>
            ) : myVote ? (
              <p className="text-[15px]">You&apos;re interested.</p>
            ) : (
              <a href={user ? "#interest" : `/auth/sign-in?next=/i/${id}`} className={`${primary} inline-block`}>
                I&apos;d use this
              </a>
            )}
          </div>
        </div>
      </section>

      {/* The one-page pitch: problem, interest, proof, status. */}
      <div className="mt-20 grid gap-14 border-t border-line pt-10">
        <Part title="Problem">
          <p className="max-w-[60ch] text-[16px] leading-relaxed">{idea.problem ?? <span className="text-ink-2">Not written down yet.</span>}</p>
        </Part>

        <Part title="Interest" id="interest">
          <p className="font-display text-[44px] leading-none [font-variant-numeric:lining-nums_tabular-nums]">{idea.interested.toLocaleString("en-US")}</p>
          <p className="mt-2 text-[15px] text-ink-2">
            {interestLine(idea.interested).replace(/^[\d,]+ /, "")}. Signed-in accounts, one each. It is interest, not demand.
          </p>
          {(voted || error) && (
            <p role={error ? "alert" : "status"} className="mt-5 max-w-[60ch] rounded-2xl border border-line p-4 text-[15px]">
              {error === "email" ? "That beta email doesn't look complete." : error ? "Your answer could not be saved. Try again." : "Saved. Only the owner sees your answers."}
            </p>
          )}
          {isOwner ? (
            <p className="mt-5 text-[14px] text-ink-2">
              You can&apos;t vote on your own idea. The answers are on{" "}
              <Link href={`/ideas/${id}`} className={link}>
                your editor
              </Link>
              .
            </p>
          ) : user ? (
            <form action={vote.bind(null, id)} className="mt-6 grid max-w-[560px] gap-5">
              <label className={label}>
                What problem would it solve for you? <span className="text-[12px]">Optional</span>
                <textarea name="problem" rows={2} maxLength={600} defaultValue={myVote?.problem ?? ""} className={field} />
              </label>
              <label className={label}>
                What do you use today? <span className="text-[12px]">Optional</span>
                <input name="workaround" maxLength={600} defaultValue={myVote?.workaround ?? ""} className={field} />
              </label>
              <label className="flex items-center gap-2 text-[14px] text-ink-2">
                <input type="checkbox" name="will_test" defaultChecked={myVote?.will_test ?? false} /> I&apos;d test an early version
              </label>
              <label className={label}>
                Email for the beta <span className="text-[12px]">Optional. Leave it empty to stay off the list.</span>
                <input name="beta_email" type="email" maxLength={254} defaultValue={myVote?.beta_email ?? ""} className={field} />
              </label>
              <p className="text-[13px] leading-relaxed text-ink-2">
                Only the idea&apos;s owner sees these answers and the email. The public card shows the count only.
              </p>
              <div className="flex flex-wrap items-center gap-4">
                <button type="submit" className={primary}>
                  {myVote ? "Update my answers" : "I'd use this"}
                </button>
              </div>
            </form>
          ) : (
            <p className="mt-5 text-[14px] text-ink-2">
              <a href={`/auth/sign-in?next=/i/${id}`} className={link}>
                Sign in
              </a>{" "}
              to count once. Only the owner sees any answers you add.
            </p>
          )}
          {myVote && (
            <form action={withdrawVote.bind(null, id)} className="mt-4">
              <button type="submit" className="text-[14px] underline decoration-line underline-offset-4">
                Withdraw my interest
              </button>
            </form>
          )}
        </Part>

        <Part title="Proof">
          <p className="text-[14px] text-ink-2">Every line on the card, with who reported it and when it was read.</p>
          <ul className="mt-5 grid gap-4">
            {card.receipts.map((r, k) => (
              <li key={k} className="grid gap-1 border-b border-line pb-4 sm:grid-cols-[180px_160px_minmax(0,1fr)] sm:gap-6">
                <span className="text-[15px]">{r.what}</span>
                <span className="font-display text-[17px] [overflow-wrap:anywhere] [font-variant-numeric:lining-nums_tabular-nums]">{r.value}</span>
                <span className="min-w-0 text-[13px] text-ink-2">
                  {r.url ? (
                    <a href={r.url} className={`${link} break-all`}>
                      {r.source}
                    </a>
                  ) : (
                    r.source
                  )}
                  <br />
                  {r.field}, read {r.fetched}
                </span>
              </li>
            ))}
          </ul>
        </Part>

        <Part title="Status">
          <p className="text-[16px]">
            {BOARD_LABEL[idea.stage]}, {idea.has_code ? "code exists" : "no code yet"}.
          </p>
          {idea.pledge ? (
            <p className="mt-2 text-[15px] text-ink-2">
              {pledgeFact(idea.pledge, now).value}. {pledgeFact(idea.pledge, now).note}.
            </p>
          ) : (
            <p className="mt-2 text-[15px] text-ink-2">No ship date pledged.</p>
          )}
        </Part>
      </div>
    </main>
  );
}

function Part({ title, id, children }: { title: string; id?: string; children: React.ReactNode }) {
  return (
    <section id={id} className="grid scroll-mt-8 gap-4 md:grid-cols-[220px_minmax(0,1fr)] md:gap-10">
      <h2 className="font-display text-[28px] leading-tight">{title}</h2>
      <div className="min-w-0">{children}</div>
    </section>
  );
}
