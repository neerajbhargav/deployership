"use client";

import { useMemo, useState } from "react";
import { TIER_NAME } from "@/lib/evidence";
import { matches, type Item } from "@/lib/collection";
import Thumb from "./Thumb";

export type ShelfRef = { id: string; title: string; caption: string; slugs: string[]; notes: string[] };
export type BuilderRef = { login: string; name: string; cards: number; best: Item["tier"]; amount: string; label: string };

const SHOWN = 8;
const appHref = (slug: string) => `/app/${encodeURIComponent(slug)}`;
// Phone: one row that scrolls sideways, bleeding to the screen edge. Wider: a 4-column grid.
const ROW =
  "grid grid-flow-col auto-cols-[64%] gap-3 overflow-x-auto [scrollbar-width:none] snap-x snap-mandatory scroll-px-4 -mx-4 px-4 pb-3 sm:auto-cols-[40%] md:mx-0 md:grid-flow-row md:grid-cols-4 md:gap-5 md:overflow-visible md:px-0 md:pb-0";
const GRID = "grid grid-cols-2 gap-x-3 gap-y-6 md:grid-cols-4 md:gap-5";

function CardThumb({ item, note }: { item: Item; note: string }) {
  return (
    <a href={appHref(item.slug)} className="group block rounded-[3.7%] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ink">
      <Thumb tier={item.tier ?? "unminted"} seed={item.slug} name={item.name} maker={item.maker} amount={item.figure.amount} label={item.figure.label} />
      <p className="mt-2.5 truncate text-[13px] text-ink-2 group-hover:text-ink [font-variant-numeric:lining-nums]">{note}</p>
    </a>
  );
}

function Shelf({ shelf, bySlug }: { shelf: ShelfRef; bySlug: Map<string, Item> }) {
  const [open, setOpen] = useState(false);
  const items = shelf.slugs.map((s) => bySlug.get(s)!);
  return (
    <section aria-labelledby={`shelf-${shelf.id}`} className="mt-14 first:mt-0">
      <div className="flex items-baseline justify-between gap-4">
        <h2 id={`shelf-${shelf.id}`} className="font-display text-[24px] leading-tight sm:text-[28px]">
          {shelf.title}
        </h2>
        {items.length > SHOWN && (
          <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} className="shrink-0 text-[14px] text-ink-2 underline decoration-line underline-offset-4 hover:text-ink">
            {open ? "Show fewer" : `Show all ${items.length}`}
          </button>
        )}
      </div>
      <p className="mt-1.5 max-w-[62ch] text-[14px] leading-relaxed text-ink-2">{shelf.caption}</p>
      <ul className={`mt-5 ${open ? GRID : ROW}`}>
        {(open ? items : items.slice(0, SHOWN)).map((item, i) => (
          <li key={item.slug} className="min-w-0 snap-start">
            <CardThumb item={item} note={shelf.notes[i]} />
          </li>
        ))}
      </ul>
    </section>
  );
}

function Registry({ items }: { items: Item[] }) {
  return (
    <ol className="mt-4 border-t border-line">
      {items.map((item) => (
        <li key={item.slug} className="border-b border-line">
          <a href={appHref(item.slug)} className="group grid grid-cols-[52px_minmax(0,1fr)_auto] items-center gap-4 py-3.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink sm:grid-cols-[64px_minmax(0,1fr)_auto] sm:gap-5">
            <Thumb swatch tier={item.tier ?? "unminted"} seed={item.slug} name={item.name} />
            <span className="min-w-0">
              <span className="block truncate font-display text-[18px] leading-tight group-hover:underline group-hover:decoration-line group-hover:underline-offset-4">{item.name}</span>
              <span className="mt-0.5 block truncate text-[13px] text-ink-2">{item.desc}</span>
              <span className="block truncate text-[13px] text-ink-2">{item.maker}</span>
            </span>
            <span className="text-right">
              <span className="block font-display text-[16px] [font-variant-numeric:lining-nums_tabular-nums]">{item.figure.amount}</span>
              <span className="mt-0.5 block text-[12px] text-ink-2">{item.tier ? TIER_NAME[item.tier] : "Not verified"}</span>
            </span>
          </a>
        </li>
      ))}
    </ol>
  );
}

export default function Collection({ items, shelves, builders }: { items: Item[]; shelves: ShelfRef[]; builders: BuilderRef[] }) {
  const [q, setQ] = useState("");
  const bySlug = useMemo(() => new Map(items.map((i) => [i.slug, i])), [items]);
  const found = useMemo(() => (q.trim() ? items.filter((i) => matches(i, q)) : null), [items, q]);

  return (
    <>
      <label className="mt-10 block max-w-[560px]">
        <span className="sr-only">Search the collection</span>
        <input
          type="search"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search by app, builder or what it does"
          autoComplete="off"
          spellCheck={false}
          className="w-full rounded-none border-0 border-b border-line bg-transparent py-3 text-[17px] text-ink outline-none placeholder:text-ink-2 focus:border-ink"
        />
      </label>

      {found ? (
        <section className="mt-10" aria-live="polite">
          <h2 className="font-display text-[24px] sm:text-[28px]">
            {found.length ? `${found.length} ${found.length === 1 ? "card" : "cards"}` : "No card matches"}
          </h2>
          {found.length ? (
            <Registry items={found} />
          ) : (
            <p className="mt-2 max-w-[52ch] text-[15px] leading-relaxed text-ink-2">Nothing has “{q.trim()}” in its name, its builder or what it does. Try a shorter word.</p>
          )}
        </section>
      ) : (
        <>
          <div className="mt-14">
            {shelves.map((s) => (
              <Shelf key={s.id} shelf={s} bySlug={bySlug} />
            ))}
          </div>

          {builders.length > 0 && (
            <section aria-labelledby="shelf-builders" className="mt-14">
              <h2 id="shelf-builders" className="font-display text-[24px] leading-tight sm:text-[28px]">
                Builders with more than one card
              </h2>
              <p className="mt-1.5 max-w-[62ch] text-[14px] leading-relaxed text-ink-2">Each builder card sums the Homebrew installs of their apps.</p>
              <ul className={`mt-5 ${ROW}`}>
                {builders.map((b) => (
                  <li key={b.login} className="min-w-0 snap-start">
                    <a href={`/b/${b.login}`} className="group block focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ink">
                      <Thumb tier={b.best ?? "unminted"} seed={`@${b.login}`} name={b.name} maker={`${b.cards} cards`} amount={b.amount} label={b.label} corner="Builder" />
                      <p className="mt-2.5 truncate text-[13px] text-ink-2 group-hover:text-ink">github.com/{b.login}</p>
                    </a>
                  </li>
                ))}
              </ul>
            </section>
          )}

          <section aria-labelledby="every-card" className="mt-16">
            <div className="flex items-baseline justify-between gap-4">
              <h2 id="every-card" className="font-display text-[24px] leading-tight sm:text-[28px]">
                Every card <span className="text-ink-2">{items.length}</span>
              </h2>
              <span className="text-[13px] text-ink-2">By installs, 12 months</span>
            </div>
            <Registry items={items} />
          </section>
        </>
      )}
    </>
  );
}
