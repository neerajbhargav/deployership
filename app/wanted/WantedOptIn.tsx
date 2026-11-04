"use client";
// The opt-in on the Your Mac result (docs/WANTED-RULES.md rule 1). Unchecked by default; only for a pasted scan.
// Checking sends the paid-app tokens this scan matched and nothing else. Unchecking removes them.
import { useEffect, useState } from "react";
import indexJson from "@/data/cask-index.json";
import pricesJson from "@/data/prices.json";
import type { Prices } from "@/lib/mac";
import type { CaskIndex } from "@/lib/match";
import { supabaseBrowser } from "@/lib/supabase/client";
import { paidTokens, wantedPrices } from "@/lib/wanted";

const WANTED = wantedPrices(pricesJson as Prices);
const NAMES = new Map((indexJson as unknown as CaskIndex).casks.map((c) => [c.token, c.name]));
export const PENDING = "deployership.wanted.pending"; // waits in this browser while the owner signs in

const list = (names: string[]) => (names.length < 3 ? names.join(" and ") : `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`);
const save = (key: string, value: string | null) => {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, value);
  } catch {}
};

type State = "idle" | "saving" | "added" | "removed" | "signin" | "error";

export default function WantedOptIn({ mode, tokens }: { mode: "scan" | "pick"; tokens: string[] }) {
  const paid = paidTokens(tokens, WANTED);
  const [checked, setChecked] = useState(false);
  const [state, setState] = useState<State>("idle");
  const [error, setError] = useState("");
  const [signedIn, setSignedIn] = useState<boolean | null>(null);
  const [earlier, setEarlier] = useState(0);

  useEffect(() => {
    if (!process.env.NEXT_PUBLIC_SUPABASE_URL) return setSignedIn(false);
    supabaseBrowser()
      .auth.getSession()
      .then(async ({ data }) => {
        setSignedIn(Boolean(data.session));
        if (!data.session) return;
        const r = await fetch("/api/wanted", { cache: "no-store" });
        if (r.ok) setEarlier(((await r.json()) as { tokens: string[] }).tokens.length);
      })
      .catch(() => setSignedIn(false));
  }, []);

  if (mode !== "scan" || !paid.length) return null;
  const names = list(paid.map((t) => NAMES.get(t) ?? t));

  const toggle = async (on: boolean) => {
    setChecked(on);
    setError("");
    const later = () => {
      save(PENDING, on ? JSON.stringify({ tokens: paid, at: new Date().toISOString() }) : null);
      setState(on ? "signin" : "idle");
    };
    if (!signedIn) return later();
    setState("saving");
    const r = await fetch("/api/wanted", on ? { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ source: "scan", tokens: paid }) } : { method: "DELETE" }).catch(() => null);
    if (r?.status === 401) {
      setSignedIn(false); // the browser had an expired session
      return later();
    }
    if (r?.ok) {
      setEarlier(on ? paid.length : 0);
      return setState(on ? "added" : "removed");
    }
    setChecked(!on);
    setError(((await r?.json().catch(() => null)) as { error?: string } | null)?.error ?? "The board didn't answer. Try again.");
    setState("error");
  };

  return (
    <section className="flex flex-col items-center">
      <div className="w-full max-w-[60ch] rounded-2xl border border-line p-4 text-[14px] leading-relaxed">
        <label className="flex cursor-pointer items-start gap-3">
          <input
            type="checkbox"
            checked={checked}
            disabled={state === "saving" || signedIn === null}
            onChange={(e) => toggle(e.target.checked)}
            className="mt-1 size-4 shrink-0 accent-current"
          />
          <span>
            <span className="block font-display text-[20px] leading-snug text-ink">Add my paid apps to the Wanted board, anonymously</span>
            <span className="mt-1 block text-ink-2">
              Sends only {names}, the paid apps this scan matched. Never your paste or any other app. One list per account, so your Mac counts once.
            </span>
          </span>
        </label>
        <div className="mt-3 pl-7 text-ink-2" aria-live="polite">
          {state === "idle" && earlier > 0 && <p>Your account already counts {earlier === 1 ? "1 paid app" : `${earlier} paid apps`} from an earlier scan. Checking this replaces them.</p>}
          {state === "saving" && <p>{checked ? "Adding your Mac" : "Removing your Mac"}</p>}
          {state === "added" && (
            <p>
              Added, with no name attached. Uncheck to remove it, or see{" "}
              <a href="/wanted" className="underline decoration-line underline-offset-4">
                the Wanted board
              </a>
              .
            </p>
          )}
          {state === "removed" && <p>Removed from the Wanted board.</p>}
          {state === "signin" && (
            <p>
              <a href="/auth/sign-in?next=/wanted/mine" className="text-ink underline decoration-line underline-offset-4">
                Sign in
              </a>{" "}
              to add them. One list per account keeps each Mac counted once. The list waits in this browser until then.
            </p>
          )}
          {state === "error" && <p role="alert">{error}</p>}
        </div>
      </div>
    </section>
  );
}
