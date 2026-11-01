import type { Metadata } from "next";
import Link from "next/link";
import UnshippedMaker from "@/components/UnshippedMaker";

export const metadata: Metadata = {
  title: "Make your Unshipped card | Deployership",
  description: "Count the ideas in your AI chats: how many got code, how many went live, and the one you keep coming back to.",
};

export default function UnshippedPage() {
  return (
    <main className="mx-auto max-w-[760px] px-4 pb-24 sm:px-8">
      <header className="flex items-baseline justify-between py-6 text-ink-2">
        <Link href="/" className="font-display text-[19px] text-ink">
          Deployership
        </Link>
      </header>
      <section className="pt-8 pb-14 sm:pt-14">
        <h1 className="font-display text-[40px] leading-[1.05] sm:text-[56px]">Your unshipped ideas</h1>
        <p className="mt-4 max-w-[48ch] text-[16px] leading-relaxed text-ink-2">
          Every idea you talked through with your AI, counted: how many got code, how many went live, and the one you keep
          coming back to.
        </p>
      </section>
      <UnshippedMaker />
    </main>
  );
}
