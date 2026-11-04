import type { Metadata } from "next";
import UnshippedMaker from "@/components/UnshippedMaker";
import { SITE_IMAGE } from "../site";

export const metadata: Metadata = {
  title: "Make your Unshipped card | Deployership",
  description: "Count the ideas in your AI chats: how many got code, how many went live, and the one you keep coming back to.",
  openGraph: { title: "Make your Unshipped card", description: "Count the ideas in your AI chats: how many got code, how many went live, and the one you keep coming back to.", images: [SITE_IMAGE] },
};

export default function UnshippedPage() {
  return (
    <main className="mx-auto max-w-[760px] px-4 pb-24 sm:px-8">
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
