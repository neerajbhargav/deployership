import type { Metadata } from "next";
import UnshippedMaker from "@/components/UnshippedMaker";
import { SITE_IMAGE } from "../site";

export const metadata: Metadata = {
  title: "Make your Unshipped card | Deployership",
  description: "Find the projects you are working on in your AI chats and make an Unshipped card for one. When it ships, it becomes a Deployership card.",
  openGraph: { title: "Make your Unshipped card", description: "Find the projects you are working on in your AI chats and make an Unshipped card for one. When it ships, it becomes a Deployership card.", images: [SITE_IMAGE] },
};

export default function UnshippedPage() {
  return (
    <main className="mx-auto max-w-[760px] px-4 pb-24 sm:px-8">
      <section className="pt-8 pb-14 sm:pt-14">
        <h1 className="font-display text-[40px] leading-[1.05] sm:text-[56px]">Make your Unshipped card</h1>
        <p className="mt-4 max-w-[48ch] text-[16px] leading-relaxed text-ink-2">
          Find the projects you are still working on in your AI chats, check them, and pick one for its matte Unshipped card.
          When it ships, it becomes a Deployership card.
        </p>
      </section>
      <UnshippedMaker />
    </main>
  );
}
