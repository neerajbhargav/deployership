import type { Metadata } from "next";
import Thumb, { RosetteDef } from "@/app/collection/Thumb";
import { today } from "@/lib/cards.server";
import { itemOf, seriesSlots } from "@/lib/collection";
import { seriesFile, shownCard } from "@/lib/collection.server";

export const metadata: Metadata = {
  title: "Series 1 | Deployership",
  description: "24 Mac apps by solo makers, revealed two a day. Every card is earned from public evidence.",
};

// A card's front reaches the HTML only after its reveal time: rebuild at most a minute late, never early.
export const revalidate = 60;

const ET = "America/New_York";
const date = (iso: string) => new Date(iso).toLocaleDateString("en-US", { timeZone: ET, month: "long", day: "numeric" });
const WORDS = ["", "one", "two", "three", "four", "five", "six"];
const time = (iso: string) => new Date(iso).toLocaleTimeString("en-US", { timeZone: ET, hour: "numeric", minute: "2-digit" });

export default async function SeriesPage() {
  const file = seriesFile();
  const t = today();
  // seriesSlots drops the slug of every pick before its reveal time, so nothing below can render it.
  const slots = await Promise.all(
    seriesSlots(file, Date.now()).map(async (s) => {
      const e = s.slug ? await shownCard(s.slug) : null;
      return { ...s, removed: !!s.slug && !e, item: e ? itemOf(e, t) : null };
    }),
  );
  const days = [...new Set(slots.map((s) => date(s.reveal)))];
  const perDay = slots.length / days.length;
  const open = slots.filter((s) => s.item).length;
  // Every sealed back is the same reverse, like a card pack: one rosette for the series.
  const back = `series-${file.series}`;

  return (
    <main className="mx-auto max-w-[1180px] px-4 pb-24 sm:px-8">

      <section className="pt-8 sm:pt-14">
        <h1 className="font-display text-[44px] leading-[1.02] sm:text-[64px]">Series 1</h1>
        <p className="mt-4 max-w-[50ch] text-[16px] leading-relaxed text-ink-2">
          {slots.length} Mac apps by solo makers, revealed {WORDS[perDay] ? `${WORDS[perDay]} a day ` : ""}from {days[0]} to {days.at(-1)}. Each card stays sealed until its
          day, then carries its serial and a First Edition stamp.
        </p>
        <p className="mt-2 text-[13px] text-ink-2">
          {open} of {slots.length} revealed. Reveals at {time(slots[0].reveal)} New York time.
        </p>
      </section>

      <RosetteDef seed={back} />
      <ol className="mt-14 grid gap-x-8 gap-y-12 md:grid-cols-2">
        {days.map((d) => (
          <li key={d}>
            <h2 className="font-display text-[22px] leading-tight [font-variant-numeric:lining-nums]">{d}</h2>
            <ul className="mt-4 grid grid-cols-2 gap-3 sm:gap-5">
              {slots
                .filter((s) => date(s.reveal) === d)
                .map((s) =>
                  s.item ? (
                    <li key={s.serial} className="min-w-0">
                      <a href={`/p/${encodeURIComponent(s.item.slug)}`} className="group block">
                        <Thumb
                          tier={s.item.tier ?? "unminted"}
                          seed={s.item.slug}
                          name={s.item.name}
                          maker={s.item.maker}
                          amount={s.item.figure.amount}
                          label={s.item.figure.label}
                          corner={s.serial}
                          stamp="First Edition"
                        />
                        <p className="mt-2.5 truncate text-[13px] text-ink-2 group-hover:text-ink">
                          {s.serial}, First Edition
                        </p>
                      </a>
                    </li>
                  ) : (
                    <li key={s.serial} className="min-w-0">
                      <Thumb tier="sealed" seed={back} name={s.removed ? "Removed" : s.serial.slice(1, 4)} />
                      <p className="mt-2.5 truncate text-[13px] text-ink-2">
                        {s.serial.split(" · ")[0]}, {s.removed ? "removed by its builder" : "sealed"}
                      </p>
                    </li>
                  ),
                )}
            </ul>
          </li>
        ))}
      </ol>
    </main>
  );
}
