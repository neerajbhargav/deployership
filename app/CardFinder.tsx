"use client";

// Builders find their app's card, then claim or remove it from the card's page.
import Link from "next/link";
import { useId, useState } from "react";

export type FinderItem = { slug: string; name: string; maker: string; repo: string };

const fold = (s: string) => s.normalize("NFKD").replace(/[̀-ͯ]/g, "").toLowerCase();
const SHOW = 6;

export default function CardFinder({ items }: { items: FinderItem[] }) {
  const [q, setQ] = useState("");
  const id = useId();
  const k = fold(q.trim());
  const hits = k ? items.filter((i) => fold(`${i.name} ${i.maker} ${i.repo} ${i.slug}`).includes(k)) : [];

  return (
    <div>
      <label htmlFor={id} className="sr-only">
        App, builder or GitHub repo
      </label>
      <input
        id={id}
        type="search"
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder="App, builder or GitHub repo"
        autoComplete="off"
        spellCheck={false}
        className="w-full rounded-full border border-line bg-transparent px-4 py-2.5 text-[15px] text-ink placeholder:text-ink-2 focus-visible:outline-2 focus-visible:outline-offset-2"
      />
      <div aria-live="polite" className="mt-2 min-h-6 text-[14px]">
        {k &&
          (hits.length ? (
            <ul>
              {hits.slice(0, SHOW).map((i) => (
                <li key={i.slug} className="border-b border-line last:border-0">
                  <Link href={`/p/${i.slug}`} className="flex items-baseline justify-between gap-4 py-2.5 hover:text-ink focus-visible:outline-2">
                    <span className="truncate">{i.name}</span>
                    <span className="shrink-0 truncate text-[13px] text-ink-2">{i.maker}</span>
                  </Link>
                </li>
              ))}
              {hits.length > SHOW && <li className="pt-2 text-[13px] text-ink-2">{hits.length - SHOW} more. Type more of the name.</li>}
            </ul>
          ) : (
            <p className="pt-1 leading-relaxed text-ink-2">No card for that yet. Cards are made from Homebrew apps released on GitHub.</p>
          ))}
      </div>
    </div>
  );
}
