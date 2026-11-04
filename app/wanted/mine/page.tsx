import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import SiteHeader from "@/app/auth/SiteHeader";
import { readOn } from "@/lib/wanted";
import { supabaseConfigured, supabaseServer } from "@/lib/supabase/server";
import Mine from "./Mine";

export const metadata: Metadata = { title: "Your Mac on the Wanted board | Deployership", robots: { index: false } };

export default async function MinePage() {
  if (!supabaseConfigured()) redirect("/wanted");
  const db = await supabaseServer();
  const { data: auth } = await db.auth.getUser();
  if (!auth.user) redirect("/auth/sign-in?next=/wanted/mine");
  const { data } = await db.from("wanted_scans").select("tokens, saved_at").maybeSingle(); // RLS: only your own row

  return (
    <main className="mx-auto max-w-[760px] px-4 pb-24 sm:px-8">
      <SiteHeader>
        <Link href="/wanted" className="underline decoration-line underline-offset-4">
          The Wanted board
        </Link>
      </SiteHeader>
      <section className="pt-8 sm:pt-14">
        <h1 className="font-display text-[40px] leading-[1.05] sm:text-[52px]">Your Mac on the Wanted board</h1>
        <p className="mt-4 max-w-[48ch] text-[16px] leading-relaxed text-ink-2">
          One list per account, never shown with your name. Public numbers count it only inside a batch of 10 Macs.
        </p>
        <Mine saved={data ? { tokens: data.tokens, on: readOn(data.saved_at) } : null} />
      </section>
    </main>
  );
}
