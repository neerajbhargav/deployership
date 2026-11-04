"use client";
// "Save to my board" on /unshipped. Saving uploads the checked ideas to a private board; the pasted reply itself never leaves.

import { useState } from "react";
import { saveImport } from "@/app/ideas/actions";
import { btn } from "@/app/ideas/ui";
import { toWire } from "@/lib/ideas";
import type { Idea } from "@/lib/unshipped";

export const PENDING = "deployership:pending-ideas";

export default function SaveToBoard({ ideas }: { ideas: Idea[] }) {
  const [state, setState] = useState<{ busy?: boolean; done?: string; error?: string }>({});
  const save = async () => {
    setState({ busy: true });
    const wire = toWire(ideas);
    const r = await saveImport(wire).catch(() => ({ error: "The projects could not be saved. Try again." }));
    if ("signin" in r) {
      // Kept in this browser only, until the board picks it up after sign-in.
      try {
        localStorage.setItem(PENDING, wire);
      } catch {}
      window.location.href = "/auth/sign-in?next=/ideas";
      return;
    }
    if ("error" in r) return setState({ error: r.error });
    setState({ done: `Saved ${r.saved} ${r.saved === 1 ? "project" : "projects"}${r.skipped ? `; ${r.skipped} were already on your board` : ""}.` });
  };

  return (
    <div className="mt-6 max-w-[60ch] text-[14px] leading-relaxed text-ink-2">
      <div className="flex flex-wrap items-center gap-4">
        <button type="button" className={btn} onClick={save} disabled={state.busy || !ideas.length}>
          Save to my board
        </button>
        {state.done && (
          <span role="status" className="text-ink">
            {state.done}{" "}
            <a href="/ideas" className="underline decoration-line underline-offset-4">
              Open your board
            </a>
          </span>
        )}
      </div>
      {state.error && (
        <p role="alert" className="mt-2 text-ink">
          {state.error}
        </p>
      )}
      <p className="mt-2">
        Saving uploads these {ideas.length} {ideas.length === 1 ? "project" : "projects"}, with their dates and chat titles, to a board only you can see.
        Your pasted reply stays in this browser.
      </p>
    </div>
  );
}
