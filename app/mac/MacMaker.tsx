"use client";

import { useEffect, useRef, useState } from "react";
import Card from "@/components/Card";
import indexJson from "@/data/cask-index.json";
import pricesJson from "@/data/prices.json";
import { key, matchApps, parseScan, type CaskIndex, type Matched } from "@/lib/match";
import { encodeMacShare, macCard, MAX_SHOWN, sponsorLabel, summarizeMac, thankList, type Mode, type Prices } from "@/lib/mac";
import WantedOptIn from "@/app/wanted/WantedOptIn";
import "./mac.css";

const index = indexJson as unknown as CaskIndex;
const prices = pricesJson as Prices;
const GRID = index.casks.filter((c) => c.grid);
const PICKABLE = index.casks.filter((c) => !c.disabled && !c.deprecated);
const BY_TOKEN = new Map(index.casks.map((c) => [c.token, c]));
const COMMAND = "system_profiler SPApplicationsDataType | pbcopy";

const button = "rounded-full border border-line px-4 py-2 text-[14px] text-ink transition-colors hover:border-ink-2 focus-visible:outline-2 focus-visible:outline-offset-2";
const primary = "rounded-full bg-ink px-6 py-3 text-[15px] text-page disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-offset-2";
const n = (x: number) => x.toLocaleString("en-US");
const readOn = (iso: string) => new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });

export default function MacMaker() {
  const [tab, setTab] = useState<"pick" | "paste">("pick");
  const [picked, setPicked] = useState<string[]>([]);
  const [query, setQuery] = useState("");
  const [paste, setPaste] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<{ mode: Mode; matched: Matched[] } | null>(null);
  const [shown, setShown] = useState<string[]>([]); // app names are private until the owner shows them
  const [copied, setCopied] = useState<"" | "command" | "link" | "failed">("");
  const cardRef = useRef<HTMLDivElement>(null);

  // A phone gets the tap-to-pick grid; a desktop, where Terminal is a keystroke away, gets the paste.
  useEffect(() => {
    if (matchMedia("(pointer: fine) and (min-width: 768px)").matches) setTab("paste");
  }, []);

  useEffect(() => {
    if (result) cardRef.current?.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" });
  }, [result]);

  const copy = async (text: string, what: "command" | "link") => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(what);
    } catch {
      setCopied("failed");
    }
    setTimeout(() => setCopied(""), 3000);
  };

  const finish = (mode: Mode, matched: Matched[]) => {
    setError(null);
    setShown([]);
    setResult({ mode, matched });
  };

  const fromPaste = () => {
    const r = parseScan(paste);
    if (!r.ok) return setError(r.error);
    if (!r.apps.length) return setError("No third-party apps in that paste. Apple's own apps and helpers inside other apps are left out.");
    finish("scan", matchApps(r.apps, index));
  };

  const fromPicks = () =>
    finish(
      "pick",
      picked.map((t) => {
        const cask = BY_TOKEN.get(t)!;
        return { app: { name: cask.name, file: cask.apps[0], appStore: false }, cask, github: Object.hasOwn(index.github, t) ? index.github[t] : null };
      }),
    );

  const q = key(query);
  const tiles = q ? PICKABLE.filter((c) => key(c.name).includes(q) || c.token.includes(q)).slice(0, 60) : GRID;
  const toggle = (list: string[], t: string) => (list.includes(t) ? list.filter((x) => x !== t) : [...list, t]);

  const today = new Date().toISOString().slice(0, 10);
  const summary = result ? summarizeMac(result.matched, result.mode, shown) : null;
  const inBrew = result ? result.matched.filter((m) => m.cask).sort((a, b) => b.cask!.installs - a.cask!.installs) : [];
  const elsewhere = result ? result.matched.filter((m) => !m.cask) : [];
  const builders = thankList([...new Set(inBrew.map((m) => m.cask!.token))], index);
  const share = summary ? encodeMacShare(summary, today) : "";
  const shareUrl = summary ? `${window.location.origin}/mac/card?${share}` : "";
  const tweet = summary ? `${summary.apps} apps on my Mac. ${summary.openSource} open source of ${summary.checked} checked, and ${summary.indie} indie builders. What's on yours?` : "";

  const downloadPng = async () => {
    const blob = await (await fetch(`/mac/og?${share}`)).blob();
    const a = Object.assign(document.createElement("a"), { href: URL.createObjectURL(blob), download: "your-mac-card.png" });
    a.click();
    URL.revokeObjectURL(a.href);
  };

  return (
    <div className="grid gap-14">
      <section>
        <h2 className="flex items-baseline gap-3 font-display text-[26px]">
          <span className="text-ink-2">1</span> Add your apps
        </h2>
        <div className="mt-5 inline-flex rounded-full border border-line p-1 text-[14px]">
          {(["pick", "paste"] as const).map((t) => (
            <button
              key={t}
              type="button"
              aria-pressed={tab === t}
              onClick={() => setTab(t)}
              className={`rounded-full px-4 py-1.5 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 ${tab === t ? "bg-ink text-page" : "text-ink-2 hover:text-ink"}`}
            >
              {t === "pick" ? "Pick them" : "Paste a scan"}
            </button>
          ))}
        </div>

        {tab === "pick" ? (
          <div className="mt-6">
            <label htmlFor="mac-search" className="sr-only">
              Search Homebrew apps
            </label>
            <input
              id="mac-search"
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={`Search ${n(PICKABLE.length)} Homebrew apps`}
              className="w-full rounded-full border border-line bg-transparent px-4 py-2.5 text-[15px] text-ink placeholder:text-ink-2"
            />
            <p className="mt-3 text-[13px] text-ink-2">{q ? `${tiles.length === 60 ? "First 60" : tiles.length} matches` : `The ${GRID.length} most installed. Tap the ones you run.`}</p>
            <ul className="mac-grid mt-3 grid max-h-[56svh] grid-cols-4 gap-x-1 gap-y-1 overflow-y-auto rounded-2xl border border-line p-2 sm:grid-cols-6">
              {tiles.map((c) => {
                const on = picked.includes(c.token);
                return (
                  <li key={c.token}>
                    <button type="button" aria-pressed={on} onClick={() => setPicked((p) => toggle(p, c.token))} className="mac-tile">
                      <span className="mac-disc" aria-hidden>
                        {c.name.trim()[0]?.toUpperCase()}
                      </span>
                      <span className="mac-tname">{c.name}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
            <div className="mt-5 flex flex-wrap items-center gap-4">
              <button type="button" disabled={!picked.length} onClick={fromPicks} className={primary}>
                Make my card
              </button>
              <span className="text-[14px] text-ink-2">{picked.length ? `${picked.length} picked` : "None picked yet"}</span>
              {picked.length > 0 && (
                <button type="button" className="text-[14px] text-ink-2 underline underline-offset-4" onClick={() => setPicked([])}>
                  Clear
                </button>
              )}
            </div>
          </div>
        ) : (
          <div className="mt-6">
            <p className="max-w-[56ch] text-[15px] leading-relaxed text-ink-2">Run this in Terminal. It copies your app list, then paste it below.</p>
            <div className="mt-3 flex flex-wrap items-center gap-3">
              <code className="rounded-xl border border-line px-3 py-2 font-mono text-[13px] [overflow-wrap:anywhere]">{COMMAND}</code>
              <button type="button" className={button} onClick={() => copy(COMMAND, "command")}>
                {copied === "command" ? "Copied" : "Copy"}
              </button>
            </div>
            {copied === "failed" && <p className="mt-2 text-[13px] text-ink-2">This browser blocked copying. Select the text and copy it.</p>}
            <form
              className="mt-5"
              onSubmit={(e) => {
                e.preventDefault();
                fromPaste();
              }}
            >
              <label htmlFor="mac-paste" className="sr-only">
                The system_profiler output
              </label>
              <textarea
                id="mac-paste"
                value={paste}
                onChange={(e) => setPaste(e.target.value)}
                placeholder="Paste here"
                rows={7}
                className="w-full rounded-2xl border border-line bg-transparent p-4 font-mono text-[13px] leading-relaxed text-ink placeholder:text-ink-2"
              />
              <button type="submit" disabled={!paste.trim()} className={`${primary} mt-4`}>
                Make my card
              </button>
            </form>
            <p className="mt-4 max-w-[60ch] text-[13px] leading-relaxed text-ink-2">
              Matching runs in this browser. Your paste is never uploaded. The plain output and <code className="font-mono">-json</code> both work.
            </p>
          </div>
        )}

        {error && (
          <p role="alert" className="mt-6 max-w-[60ch] rounded-2xl border border-line p-4 text-[15px] leading-relaxed">
            {error}
          </p>
        )}
      </section>

      {summary && result && (
        <>
          <section ref={cardRef} className="flex scroll-mt-6 flex-col items-center">
            <Card data={macCard(summary, index, prices, today)} tier="common" className="mac-card" />
          </section>

          <section>
            <h2 className="flex items-baseline gap-3 font-display text-[26px]">
              <span className="text-ink-2">2</span> Thank them
            </h2>
            {builders.length ? (
              <>
                <p className="mt-2 max-w-[56ch] text-[15px] leading-relaxed text-ink-2">
                  {builders.length === 1 ? "One indie builder makes" : `${builders.length} indie builders make`} apps you run. Their links go straight to them.
                </p>
                <ul className="mt-5 grid gap-px overflow-hidden rounded-2xl border border-line bg-line">
                  {builders.map((b) => (
                    <li key={b.login} className="bg-page p-4">
                      <p className="font-display text-[21px] leading-tight">{b.name}</p>
                      <p className="mt-1 text-[14px] text-ink-2">{b.apps.map((a) => a.name).join(", ")}</p>
                      <div className="mt-3 flex flex-wrap gap-2">
                        {b.sponsors.length ? (
                          b.sponsors.map((s) => (
                            <a key={s.url} href={s.url} target="_blank" rel="noreferrer" className={button}>
                              {sponsorLabel(s)}
                            </a>
                          ))
                        ) : (
                          <a href={`https://github.com/${b.repo}`} target="_blank" rel="noreferrer" className={button}>
                            Star on GitHub
                          </a>
                        )}
                      </div>
                    </li>
                  ))}
                </ul>
                <p className="mt-3 text-[12px] leading-relaxed text-ink-2">
                  Sponsor links come from each repo&apos;s FUNDING.yml on GitHub. Builders without one get a link to their repo.
                </p>
                <button
                  type="button"
                  className="mt-4 text-[14px] underline underline-offset-4"
                  onClick={() => setShown((s) => [...new Set([...s, ...builders.flatMap((b) => b.apps.map((a) => a.token))])].slice(0, MAX_SHOWN))}
                >
                  Show their apps on the shared card
                </button>
              </>
            ) : (
              <p className="mt-2 max-w-[56ch] text-[15px] leading-relaxed text-ink-2">
                None of these apps is from an indie builder we have on file yet. We check apps whose Homebrew entry links a GitHub repo.
              </p>
            )}
          </section>

          <section>
            <h2 className="flex items-baseline gap-3 font-display text-[26px]">
              <span className="text-ink-2">3</span> Choose what the link shows
            </h2>
            <p className="mt-2 max-w-[56ch] text-[15px] leading-relaxed text-ink-2">
              A shared card carries the counts. App names stay off it unless you show them, up to {MAX_SHOWN}.
            </p>
            <ul className="mt-4">
              {inBrew.map((m) => {
                const c = m.cask!;
                const on = shown.includes(c.token);
                const facts = [m.github && `By ${m.github.maker.name ?? m.github.maker.login}`, m.github?.open_source && m.github.license, `${n(c.installs)} installs`].filter(Boolean);
                return (
                  <li key={m.app.file} className="flex items-center gap-4 border-t border-line py-3">
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[15px]">{c.name}</p>
                      <p className="truncate text-[13px] text-ink-2">{facts.join(", ")}</p>
                    </div>
                    <label className="flex shrink-0 items-center gap-2 text-[14px] text-ink-2">
                      <input
                        type="checkbox"
                        checked={on}
                        disabled={!on && shown.length >= MAX_SHOWN}
                        onChange={() => setShown((s) => toggle(s, c.token))}
                        className="size-4 accent-current"
                      />
                      Show
                    </label>
                  </li>
                );
              })}
            </ul>
            {elsewhere.length > 0 && (
              <details className="border-t border-line pt-3 text-[14px] text-ink-2">
                <summary className="cursor-pointer">
                  {elsewhere.length} {elsewhere.length === 1 ? "app isn't" : "apps aren't"} in Homebrew
                </summary>
                <p className="mt-2">Counted in your apps, with no Homebrew or GitHub facts. They never appear on a shared card.</p>
                <ul className="mt-2 grid gap-1">
                  {elsewhere.map((m) => (
                    <li key={m.app.file}>
                      {m.app.name}
                      {m.app.appStore ? ", from the App Store" : ""}
                    </li>
                  ))}
                </ul>
              </details>
            )}
            <p className="mt-4 text-[12px] leading-relaxed text-ink-2">
              Installs: Homebrew install events in the last 365 days, not people, read {readOn(index.sources.installs.fetched_at)}. Licenses and builders: GitHub, read{" "}
              {readOn(index.sources.github.fetched_at)}.
            </p>
          </section>

          <section className="flex flex-col items-center">
            <div className="w-full max-w-[60ch] rounded-2xl border border-line p-4 text-[14px] leading-relaxed">
              <h3 className="font-display text-[20px]">What a share link makes public</h3>
              <ul className="mt-2 grid list-disc gap-1 pl-5 text-ink-2">
                <li>
                  {summary.apps} apps, {summary.mode === "scan" ? `${summary.homebrew} in Homebrew, ` : ""}
                  {summary.openSource} open source of {summary.checked} checked, {summary.indie} indie builders
                </li>
                <li>{summary.mode === "scan" ? "That the list came from a scan" : "That you picked the apps by hand"}</li>
                <li>
                  {shown.length
                    ? `The apps you chose to show: ${shown.map((t) => BY_TOKEN.get(t)?.name ?? t).join(", ")}`
                    : "No app names. Show some above to put them on the card."}
                </li>
                <li>The date you made the card: {today}</li>
              </ul>
              <p className="mt-2 text-ink-2">
                Never in the link: {summary.mode === "scan" ? "your paste, and " : ""}every app you didn&apos;t show. The link is plain text, so anyone with it can read the
                list above.
              </p>
            </div>
            <div className="mt-6 flex flex-wrap justify-center gap-3">
              <a className={button} href={`https://twitter.com/intent/tweet?text=${encodeURIComponent(tweet)}&url=${encodeURIComponent(shareUrl)}`} target="_blank" rel="noreferrer">
                Share on X
              </a>
              <button type="button" className={button} onClick={downloadPng}>
                Download PNG
              </button>
              <button type="button" className={button} onClick={() => copy(shareUrl, "link")}>
                {copied === "link" ? "Copied" : "Copy link"}
              </button>
            </div>
          </section>
          <WantedOptIn mode={result.mode} tokens={inBrew.map((m) => m.cask!.token)} />
        </>
      )}
    </div>
  );
}
