import type { Metadata } from "next";
import { SITE_IMAGE } from "../site";
import MacMaker from "./MacMaker";

const description = "The apps on your Mac, counted: how many are open source, and the indie builders who made them.";
export const metadata: Metadata = { title: "Your Mac card | Deployership", description, openGraph: { title: "Make your Mac card", description, images: [SITE_IMAGE] } };

export default function MacPage() {
  return (
    <main className="mx-auto max-w-[760px] px-4 pb-24 sm:px-8">
      <section className="pt-8 pb-12 sm:pt-14">
        <h1 className="font-display text-[40px] leading-[1.05] sm:text-[56px]">Your Mac</h1>
        <p className="mt-4 max-w-[46ch] text-[16px] leading-relaxed text-ink-2">
          The apps you run, counted: how many are open source, and the indie builders who made them. Then thank them.
        </p>
      </section>
      <MacMaker />
    </main>
  );
}
