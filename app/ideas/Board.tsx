"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { saveImport, setStage } from "@/app/ideas/actions";
import { PENDING } from "@/app/ideas/SaveToBoard";
import { BOARD_LABEL, BOARD_STAGES, type BoardStage, type IdeaRow } from "@/lib/ideas";

const month = (d: string) => new Date(d.length === 10 ? `${d}T00:00:00Z` : d).toLocaleDateString("en-US", { month: "short", year: "numeric", timeZone: "UTC" });

export default function Board({ ideas }: { ideas: IdeaRow[] }) {
  const router = useRouter();
  const [list, setList] = useState(ideas);
  const [note, setNote] = useState<string | null>(null);
  const [, start] = useTransition();
  useEffect(() => setList(ideas), [ideas]);

  // Ideas saved from /unshipped before signing in wait in this browser until now.
  useEffect(() => {
    let wire: string | null = null;
    try {
      wire = localStorage.getItem(PENDING);
    } catch {}
    if (!wire) return;
    localStorage.removeItem(PENDING); // taken before the save, so a second run of this effect can't save it twice
    saveImport(wire).then((r) => {
      if ("saved" in r) {
        setNote(`Saved ${r.saved} ${r.saved === 1 ? "idea" : "ideas"} from your Unshipped import${r.skipped ? `; ${r.skipped} were already here` : ""}.`);
        router.refresh();
      } else {
        localStorage.setItem(PENDING, wire!);
        setNote("error" in r ? r.error : "Sign in to save the ideas you imported.");
      }
    });
  }, [router]);

  const move = (id: string, stage: BoardStage) => {
    setList((l) => l.map((i) => (i.id === id ? { ...i, stage } : i)));
    start(() => setStage(id, stage));
  };

  const columns = BOARD_STAGES.map((stage) => ({ stage, ideas: list.filter((i) => i.stage === stage) })).filter((c) => c.ideas.length);

  return (
    <>
      {note && (
        <p role="status" className="mb-10 max-w-[60ch] rounded-2xl border border-line p-4 text-[15px] leading-relaxed">
          {note}
        </p>
      )}
      {list.length === 0 ? (
        <div className="max-w-[52ch] border-t border-line pt-10 text-[15px] leading-relaxed text-ink-2">
          <p>Nothing here yet.</p>
          <Link href="/unshipped" className="mt-4 inline-block rounded-full bg-ink px-6 py-3 text-[15px] text-page">
            Import the ideas from your AI chats
          </Link>
        </div>
      ) : (
        <div className="grid gap-x-6 gap-y-12 border-t border-line pt-10 md:grid-cols-[repeat(auto-fill,minmax(250px,1fr))]">
          {columns.map(({ stage, ideas: col }) => (
            <section key={stage} aria-labelledby={`stage-${stage}`} className="min-w-0">
              <h2 id={`stage-${stage}`} className="flex items-baseline justify-between font-display text-[22px]">
                {BOARD_LABEL[stage]}
                <span className="font-body text-[13px] text-ink-2">{col.length}</span>
              </h2>
              <ul className="mt-4 grid gap-3">
                {col.map((i) => (
                  <li key={i.id} className="flex items-start justify-between gap-3 rounded-2xl border border-line p-4 md:flex-col">
                    <div className="min-w-0">
                    <Link href={`/ideas/${i.id}`} className="block text-[16px] leading-snug text-ink [overflow-wrap:anywhere] hover:underline hover:decoration-line hover:underline-offset-4">
                      {i.title}
                    </Link>
                    <p className="mt-1.5 text-[13px] text-ink-2">
                      {i.first_mentioned ? `${month(i.first_mentioned)}${i.chats ? `, ${i.chats} ${i.chats === 1 ? "chat" : "chats"}` : ""}` : `Added ${month(i.created_at)}`}
                      {i.has_code && ", code exists"}
                      {i.published && <span className="text-ink">, public</span>}
                    </p>
                    </div>
                    <label className="shrink-0 text-[13px] text-ink-2">
                      <span className="sr-only">Stage for {i.title}</span>
                      <select
                        value={i.stage}
                        onChange={(e) => move(i.id, e.target.value as BoardStage)}
                        className="max-w-[112px] rounded-lg border border-line bg-transparent px-2 py-1 text-[13px] text-ink"
                      >
                        {BOARD_STAGES.map((s) => (
                          <option key={s} value={s}>
                            {BOARD_LABEL[s]}
                          </option>
                        ))}
                      </select>
                    </label>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}
    </>
  );
}
