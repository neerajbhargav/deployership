"use client";
// Add the list that waited in this browser during sign-in, or remove the account's list. Same API as the Your Mac option.
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import indexJson from "@/data/cask-index.json";
import { btn, link, primary } from "@/app/ideas/ui";
import type { CaskIndex } from "@/lib/match";
import { PENDING } from "../WantedOptIn";

const NAMES = new Map((indexJson as unknown as CaskIndex).casks.map((c) => [c.token, c.name]));
const names = (tokens: string[]) => tokens.map((t) => NAMES.get(t) ?? t).join(", ");

export default function Mine({ saved }: { saved: { tokens: string[]; on: string } | null }) {
  const router = useRouter();
  const [pending, setPending] = useState<string[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    try {
      const p = JSON.parse(localStorage.getItem(PENDING) ?? "null") as { tokens?: unknown } | null;
      if (Array.isArray(p?.tokens) && p.tokens.every((t) => typeof t === "string")) setPending(p.tokens as string[]);
    } catch {}
  }, []);

  const send = async (init: RequestInit) => {
    setBusy(true);
    setError("");
    const r = await fetch("/api/wanted", init).catch(() => null);
    setBusy(false);
    if (!r?.ok) return setError(((await r?.json().catch(() => null)) as { error?: string } | null)?.error ?? "The board didn't answer. Try again.");
    try {
      localStorage.removeItem(PENDING);
    } catch {}
    setPending(null);
    router.refresh();
  };

  return (
    <div className="mt-10 grid gap-6">
      {pending && (
        <div className="rounded-2xl border border-line p-5 text-[15px] leading-relaxed">
          <p className="font-display text-[22px] leading-snug">From your last scan in this browser</p>
          <p className="mt-1 text-ink-2">{names(pending)}. Only these tokens are sent.</p>
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <button type="button" disabled={busy} className={primary} onClick={() => send({ method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ source: "scan", tokens: pending }) })}>
              {saved ? "Replace my list with these" : "Add them"}
            </button>
            <button
              type="button"
              disabled={busy}
              className="text-[14px] text-ink-2 underline decoration-line underline-offset-4"
              onClick={() => {
                try {
                  localStorage.removeItem(PENDING);
                } catch {}
                setPending(null);
              }}
            >
              Don&apos;t add them
            </button>
          </div>
        </div>
      )}

      {saved ? (
        <div className="rounded-2xl border border-line p-5 text-[15px] leading-relaxed">
          <p className="font-display text-[22px] leading-snug">Counted since {saved.on}</p>
          <p className="mt-1 text-ink-2">{names(saved.tokens)}.</p>
          <button type="button" disabled={busy} className={`${btn} mt-4`} onClick={() => send({ method: "DELETE" })}>
            Remove my Mac
          </button>
        </div>
      ) : (
        !pending && (
          <p className="max-w-[56ch] text-[15px] leading-relaxed text-ink-2">
            Nothing from this account yet. Paste a scan on{" "}
            <a href="/mac" className={link}>
              Your Mac
            </a>
            , then check the Wanted option.
          </p>
        )
      )}
      {error && (
        <p role="alert" className="rounded-2xl border border-line p-4 text-[15px]">
          {error}
        </p>
      )}
    </div>
  );
}
