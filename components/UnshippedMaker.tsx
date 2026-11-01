"use client";

import { useState } from "react";
import Card from "@/components/Card";
import {
  BUILDERS,
  CAUSES,
  decodeShare,
  encodeShare,
  IMPORT_PROMPT,
  parseImport,
  STAGE_LABEL,
  STAGES,
  summarize,
  unshippedCard,
  type Cause,
  type Idea,
} from "@/lib/unshipped";

const button = "rounded-full border border-line px-4 py-2 text-[14px] text-ink transition-colors hover:border-ink-2 focus-visible:outline-2 focus-visible:outline-offset-2";
const field = "rounded-lg border border-line bg-transparent px-2 py-1.5 text-[14px] text-ink";
const stopped = (i: Idea) => i.stage !== "building" && i.stage !== "live";

export default function UnshippedMaker() {
  const [reply, setReply] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [ideas, setIdeas] = useState<Idea[] | null>(null);
  const [dropped, setDropped] = useState<{ title: string; reason: string }[]>([]);
  const [assistant, setAssistant] = useState<string | null>(null);
  const [hide, setHide] = useState(true); // titles are private until the owner shows them
  const [copied, setCopied] = useState<"" | "prompt" | "link" | "failed">("");

  // The clipboard API needs https; on a plain-http preview, say so instead of failing silently.
  const copy = async (text: string, what: "prompt" | "link") => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(what);
    } catch {
      setCopied("failed");
    }
    setTimeout(() => setCopied(""), 3000);
  };

  const edit = (k: number, patch: Partial<Idea>) =>
    setIdeas((list) => list && list.map((i, n) => (n === k ? { ...i, ...patch, ...(patch.stage && !stopped({ ...i, ...patch }) ? { cause: null } : {}) } : i)));

  const summary = ideas?.length ? summarize(ideas) : null;
  const today = new Date().toISOString().slice(0, 10);
  const code = summary ? encodeShare(summary, hide) : "";
  const shared = summary ? decodeShare(code) : null; // exactly what the link carries
  const shareUrl = summary ? `${window.location.origin}/u?c=${code}&d=${today}` : "";
  const tweet = summary
    ? `${summary.ideas} ideas in my AI chats. ${summary.gotCode} got code. ${summary.live} live. ${BUILDERS[summary.builder].name}. What's in yours?`
    : "";

  const downloadPng = async () => {
    const blob = await (await fetch(`/u/og?c=${code}`)).blob();
    const a = Object.assign(document.createElement("a"), { href: URL.createObjectURL(blob), download: "unshipped-card.png" });
    a.click();
    URL.revokeObjectURL(a.href);
  };

  return (
    <div className="grid gap-14">
      <section>
        <h2 className="flex items-baseline gap-3 font-display text-[26px]">
          <span className="text-ink-2">1</span> Copy the prompt into ChatGPT, Claude or Gemini
        </h2>
        <p className="mt-2 max-w-[56ch] text-[15px] leading-relaxed text-ink-2">
          It only works where the assistant can see your past chats. If it can&apos;t, it says so instead of guessing.
        </p>
        <pre className="mt-5 max-h-[220px] overflow-auto whitespace-pre-wrap [overflow-wrap:anywhere] rounded-2xl border border-line p-4 font-mono text-[12.5px] leading-relaxed text-ink-2">
          {IMPORT_PROMPT}
        </pre>
        <button type="button" className={`${button} mt-4`} onClick={() => copy(IMPORT_PROMPT, "prompt")}>
          {copied === "prompt" ? "Copied" : "Copy prompt"}
        </button>
        {copied === "failed" && <p className="mt-2 text-[13px] text-ink-2">This browser blocked copying. Select the text and copy it.</p>}
      </section>

      <section>
        <h2 className="flex items-baseline gap-3 font-display text-[26px]">
          <span className="text-ink-2">2</span> Paste its reply
        </h2>
        <form
          className="mt-5"
          onSubmit={(e) => {
            e.preventDefault();
            const r = parseImport(reply);
            setError(r.ok ? (r.ideas.length ? null : "None of the ideas had both a date and a chat title, so there is nothing to count.") : r.error);
            setIdeas(r.ok && r.ideas.length ? r.ideas : null);
            setDropped(r.ok ? r.dropped : []);
            setAssistant(r.ok ? r.assistant : null);
          }}
        >
          <label htmlFor="reply" className="sr-only">
            The assistant&apos;s reply
          </label>
          <textarea
            id="reply"
            value={reply}
            onChange={(e) => setReply(e.target.value)}
            placeholder="Paste the whole reply here"
            rows={7}
            className="w-full rounded-2xl border border-line bg-transparent p-4 font-mono text-[13px] leading-relaxed text-ink placeholder:text-ink-2"
          />
          <button type="submit" disabled={!reply.trim()} className="mt-4 rounded-full bg-ink px-6 py-3 text-[15px] text-page disabled:opacity-40">
            Make my card
          </button>
        </form>
        <p className="mt-4 max-w-[60ch] text-[13px] leading-relaxed text-ink-2">
          Your reply is read in this browser and never uploaded. Nothing is shared until you share a link, and the page lists what the link
          contains first.
        </p>

        {error && (
          <p role="alert" className="mt-6 max-w-[60ch] rounded-2xl border border-line p-4 text-[15px] leading-relaxed">
            {error}
          </p>
        )}
        {dropped.length > 0 && (
          <details className="mt-4 max-w-[60ch] text-[14px] text-ink-2">
            <summary className="cursor-pointer">
              {dropped.length} {dropped.length === 1 ? "idea was" : "ideas were"} left out
            </summary>
            <ul className="mt-2 grid gap-1">
              {dropped.map((d, k) => (
                <li key={k}>
                  {d.title}: {d.reason}
                </li>
              ))}
            </ul>
          </details>
        )}
      </section>

      {ideas && (
        <section>
          <h2 className="flex items-baseline gap-3 font-display text-[26px]">
            <span className="text-ink-2">3</span> Check the ideas
          </h2>
          <p className="mt-2 max-w-[56ch] text-[15px] leading-relaxed text-ink-2">
            Fix anything your assistant got wrong. The card updates as you edit.
          </p>
          <details className="mt-4">
            <summary className="cursor-pointer text-[15px]">
              {ideas.length} {ideas.length === 1 ? "idea" : "ideas"}
            </summary>
            <ul className="mt-3 grid gap-3">
              {ideas.map((i, k) => (
                <li key={k} className="rounded-2xl border border-line p-3">
                  <input aria-label="Title" value={i.title} onChange={(e) => edit(k, { title: e.target.value })} className={`${field} w-full`} />
                  <div className="mt-2 flex flex-wrap items-center gap-2 text-[13px] text-ink-2">
                    <select aria-label="Stage" value={i.stage} onChange={(e) => edit(k, { stage: e.target.value as Idea["stage"] })} className={field}>
                      {STAGES.map((st) => (
                        <option key={st} value={st}>
                          {STAGE_LABEL[st]}
                        </option>
                      ))}
                    </select>
                    <label className="flex items-center gap-1.5">
                      <input type="checkbox" checked={i.hasCode} onChange={(e) => edit(k, { hasCode: e.target.checked })} /> Code exists
                    </label>
                    {stopped(i) && (
                      <select
                        aria-label="Cause of death"
                        value={i.cause ?? ""}
                        onChange={(e) => edit(k, { cause: (e.target.value || null) as Cause | null })}
                        className={field}
                      >
                        <option value="">No cause given</option>
                        {(Object.keys(CAUSES) as Cause[]).map((c) => (
                          <option key={c} value={c}>
                            {CAUSES[c]}
                          </option>
                        ))}
                      </select>
                    )}
                    <label className="flex items-center gap-1.5">
                      Chats
                      <input
                        type="number"
                        min={1}
                        max={9999}
                        value={i.chats}
                        onChange={(e) => edit(k, { chats: Math.min(9999, Math.max(1, Math.floor(Number(e.target.value)) || 1)) })}
                        className={`${field} w-16`}
                      />
                    </label>
                    <button type="button" className="underline underline-offset-4" onClick={() => setIdeas(ideas.filter((_, n) => n !== k))}>
                      Remove
                    </button>
                  </div>
                  <p className="mt-2 text-[12px] text-ink-2">
                    First mentioned {i.firstMentioned} in &ldquo;{i.sourceChat}&rdquo;
                  </p>
                </li>
              ))}
            </ul>
          </details>
        </section>
      )}

      {summary && shared && (
        <section className="flex flex-col items-center">
          <Card
            data={unshippedCard(summary, {
              hideTitles: hide,
              source: `${assistant ?? "Your assistant"}, your chat history`,
              date: today,
              dropped: dropped.length,
            })}
            tier="unminted"
          />

          <div className="mt-8 w-full max-w-[60ch] rounded-2xl border border-line p-4 text-[14px] leading-relaxed">
            <h3 className="font-display text-[20px]">What a share link makes public</h3>
            <ul className="mt-2 grid list-disc gap-1 pl-5 text-ink-2">
              <li>
                {shared.ideas} ideas, {shared.gotCode} got code, {shared.live} live; by stage{" "}
                {STAGES.map((st) => `${shared.pipeline[st]} ${STAGE_LABEL[st].toLowerCase()}`).join(", ")}
              </li>
              <li>Builder type: {BUILDERS[shared.builder].name}, computed from those counts</li>
              {shared.topCause && (
                <li>
                  Top cause of death: {CAUSES[shared.topCause.cause]}, {shared.topCause.count} of {shared.topCause.of}
                </li>
              )}
              {shared.comeback && (
                <li>
                  The one you keep coming back to: {shared.comeback.title ? `"${shared.comeback.title}"` : "title hidden"}, {shared.comeback.chats}{" "}
                  chats, first on {shared.comeback.since}
                </li>
              )}
              <li>The date you made the card: {today}</li>
            </ul>
            <p className="mt-2 text-ink-2">
              Never in the link: your pasted reply, chat titles, and the titles of every other idea. Anyone with the link can read the list
              above. It is encoded, not encrypted.
            </p>
          </div>

          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <button type="button" className={button} aria-pressed={!hide} onClick={() => setHide((h) => !h)}>
              {hide ? "Show title on card" : "Hide title"}
            </button>
            <a
              className={button}
              href={`https://twitter.com/intent/tweet?text=${encodeURIComponent(tweet)}&url=${encodeURIComponent(shareUrl)}`}
              target="_blank"
              rel="noreferrer"
            >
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
      )}
    </div>
  );
}
