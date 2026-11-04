import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import SiteHeader from "@/app/auth/SiteHeader";
import { addIdea } from "@/app/ideas/actions";
import Board from "@/app/ideas/Board";
import { field, primary } from "@/app/ideas/ui";
import type { IdeaRow } from "@/lib/ideas";
import { supabaseConfigured, supabaseServer } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Your ideas | Deployership", robots: { index: false } };

export default async function IdeasPage() {
  if (!supabaseConfigured()) redirect("/auth/sign-in");
  const db = await supabaseServer();
  const { data: auth } = await db.auth.getUser();
  if (!auth.user) redirect("/auth/sign-in?next=/ideas");
  const { data } = await db.from("ideas").select("*").order("created_at", { ascending: false });
  const ideas = (data ?? []) as IdeaRow[];
  const published = ideas.filter((i) => i.published).length;

  return (
    <main className="mx-auto max-w-[1180px] px-4 pb-24 sm:px-8">
      <SiteHeader>
        <Link href="/unshipped" className="underline decoration-line underline-offset-4">
          Import from your AI chats
        </Link>
        <form action="/auth/sign-out" method="post">
          <button type="submit" className="underline decoration-line underline-offset-4">
            Sign out
          </button>
        </form>
      </SiteHeader>

      <section className="pt-8 pb-12 sm:pt-14">
        <h1 className="font-display text-[40px] leading-[1.05] sm:text-[56px]">Your ideas</h1>
        <p className="mt-4 max-w-[60ch] text-[16px] leading-relaxed text-ink-2 [text-wrap:pretty]">
          {ideas.length
            ? `${ideas.length} ${ideas.length === 1 ? "idea" : "ideas"}, ${published ? `${published} published` : "all private"}. An idea is public only after you publish it.`
            : "Private until you publish one. Add an idea, or bring in every idea from your AI chats at once."}
        </p>
        <form action={addIdea} className="mt-8 flex max-w-[560px] gap-3">
          <label htmlFor="new-idea" className="sr-only">
            A new idea
          </label>
          <input id="new-idea" name="title" required maxLength={80} placeholder="A new idea, in a few words" className={field} />
          <button type="submit" className={`${primary} shrink-0`}>
            Add
          </button>
        </form>
      </section>

      <Board ideas={ideas} />
    </main>
  );
}
