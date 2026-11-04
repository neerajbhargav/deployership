// /render/<slug>: the card alone on a square stage, posed by script, for scripts/mint.mjs (tilt video frames) and stills.
// ?angle=<rotateY>,<rotateX> in degrees poses a still, e.g. ?angle=-12,8. Not for people; not indexed.
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Card from "@/components/Card";
import { cardSlugs, loadCard, today } from "@/lib/cards.server";
import { proofCard } from "@/lib/proof";
import Pose from "./Pose";

type Props = { params: Promise<{ slug: string }> };

export const dynamicParams = false;
export const generateStaticParams = () => cardSlugs().map((slug) => ({ slug }));
export const metadata: Metadata = { robots: { index: false } };

// --tilt 24deg maps the 0..1 pose range to ±12° of rotateY. Transitions off, so every frame shows exactly its pose.
const css = `
html, body { overflow: hidden; }
.render-stage .dc { --tilt: 24deg; transition: none !important; }
.render-stage .dc-button { display: none; }
`;

export default async function RenderPage({ params }: Props) {
  const e = loadCard((await params).slug);
  if (!e) notFound();
  const { data, tier } = proofCard(e, today());
  return (
    <main className="render-stage grid h-screen place-items-center">
      <style>{css}</style>
      <div className="w-[84vmin]">
        <Card data={data} tier={tier ?? "unminted"} />
      </div>
      <Pose />
    </main>
  );
}
