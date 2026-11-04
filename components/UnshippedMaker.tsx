"use client";

import { useState } from "react";
import Card from "@/components/Card";
import SaveToBoard from "@/app/ideas/SaveToBoard";
import {
  daysInProgress,
  decodeShare,
  encodeShare,
  IMPORT_PROMPT,
  parseImport,
  STAGE_LABEL,
  toProject,
  UNSHIPPED_STAGES,
  unshippedCard,
  type Idea,
  type ImportResult,
} from "@/lib/unshipped";
import { checkReply, historyPrompt, type Chat } from "@/cli/core.mjs";
import { readExport, type ExportSource } from "@/lib/importers/export";

const button = "rounded-full border border-line px-4 py-2 text-[14px] text-ink transition-colors hover:border-ink-2 focus-visible:outline-2 focus-visible:outline-offset-2";
const field = "rounded-lg border border-line bg-transparent px-2 py-1.5 text-[14px] text-ink";

export default function UnshippedMaker() {
  const [reply, setReply] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [ideas, setIdeas] = useState<Idea[] | null>(null);
  const [dropped, setDropped] = useState<{ title: string; reason: string }[]>([]);
  const [assistant, setAssistant] = useState<string | null>(null);
  const [hide, setHide] = useState(true); // titles are private until the owner shows them
  const [pick, setPick] = useState(0); // the project whose Unshipped card is shown
  const [copied, setCopied] = useState<"" | "prompt" | "link" | "failed">("");
  // Accurate mode: a data export read in this browser. `imported` names the source once a reply was checked against it.
  const [history, setHistory] = useState<{ source: ExportSource; chats: Chat[] } | null>(null);
  const [reading, setReading] = useState<{ busy: boolean; text: string } | null>(null);
  const [imported, setImported] = useState<string | null>(null);

  const load = async (file: File | undefined) => {
    if (!file) return;
    setReading({ busy: true, text: `Reading ${file.name}` });
    try {
      const h = await readExport(file);
      if (!h.chats.length) throw new Error("This export has no chats with a message and a date.");
      setHistory(h);
      setReading(null);
    } catch (e) {
      setReading({ busy: false, text: e instanceof Error ? e.message : "This file couldn't be read." });
    }
  };
  const chatList = history ? historyPrompt(history.chats) : "";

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

  const edit = (k: number, patch: Partial<Idea>) => setIdeas((list) => list && list.map((i, n) => (n === k ? { ...i, ...patch } : i)));

  const today = new Date().toISOString().slice(0, 10);
  const chosen = ideas?.length ? ideas[Math.min(pick, ideas.length - 1)] : null;
  const project = chosen ? toProject(chosen) : null;
  const code = project ? encodeShare(project, hide) : "";
  const shared = project ? decodeShare(code, today) : null; // exactly what the link carries
  const shareUrl = shared ? `${window.location.origin}/u?c=${code}&d=${today}` : "";
  const days = shared ? daysInProgress(shared.firstMentioned, today) : 0;
  const tweet = shared ? `${shared.title ? `Building ${shared.title}` : "Building something"}. Day ${days}, not shipped yet. What are you working on?` : "";

  const downloadPng = async () => {
    const blob = await (await fetch(`/u/og?c=${code}&d=${today}`)).blob();
    const a = Object.assign(document.createElement("a"), { href: URL.createObjectURL(blob), download: "unshipped-card.png" });
    a.click();
    URL.revokeObjectURL(a.href);
  };

  return (
    <div className="grid gap-14">
      <section>
        <h2 className="flex items-baseline gap-3 font-display text-[26px]">
          <span className="text-ink-2">1</span> {history ? "Copy the prompt and your chat list into any assistant" : "Copy the prompt into ChatGPT, Claude or Gemini"}
        </h2>
        <p className="mt-2 max-w-[56ch] text-[15px] leading-relaxed text-ink-2">
          {history
            ? `${history.chats.length.toLocaleString("en-US")} chats from your ${history.source} export, ${history.chats[0].date} to ${history.chats.at(-1)!.date}, read in this browser. Your assistant picks out the projects you are working on, then every date and chat title it gives is checked against the export.`
            : "It only works where the assistant can see your past chats. If it can't, it says so instead of guessing."}
        </p>
        <pre className="mt-5 max-h-[220px] overflow-auto whitespace-pre-wrap [overflow-wrap:anywhere] rounded-2xl border border-line p-4 font-mono text-[12.5px] leading-relaxed text-ink-2">
          {history ? chatList : IMPORT_PROMPT}
        </pre>
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <button type="button" className={button} onClick={() => copy(history ? chatList : IMPORT_PROMPT, "prompt")}>
            {copied === "prompt" ? "Copied" : history ? "Copy prompt and chat list" : "Copy prompt"}
          </button>
          {history && (
            <>
              <button
                type="button"
                className={button}
                onClick={() => {
                  const a = Object.assign(document.createElement("a"), { href: URL.createObjectURL(new Blob([chatList], { type: "text/plain" })), download: "deployership-chat-list.txt" });
                  a.click();
                  URL.revokeObjectURL(a.href);
                }}
              >
                Download as a file
              </button>
              <button type="button" className="text-[14px] text-ink-2 underline underline-offset-4" onClick={() => setHistory(null)}>
                Use the quick prompt instead
              </button>
            </>
          )}
        </div>
        {history && (
          <p className="mt-2 text-[13px] text-ink-2">
            {Math.ceil(new Blob([chatList]).size / 1024).toLocaleString("en-US")} KB. If it is too long to paste, attach the file instead.
          </p>
        )}
        {copied === "failed" && <p className="mt-2 text-[13px] text-ink-2">This browser blocked copying. Select the text and copy it.</p>}

        {!history && (
          <div
            className={`mt-8 rounded-2xl border p-5 transition-colors ${reading?.busy ? "border-ink-2" : "border-line"} [&.drag]:border-ink-2`}
            onDragOver={(e) => {
              e.preventDefault();
              e.currentTarget.classList.add("drag");
            }}
            onDragLeave={(e) => e.currentTarget.classList.remove("drag")}
            onDrop={(e) => {
              e.preventDefault();
              e.currentTarget.classList.remove("drag");
              load(e.dataTransfer.files[0]);
            }}
          >
            <h3 className="font-display text-[20px]">More accurate: use your data export</h3>
            <p className="mt-2 max-w-[60ch] text-[14px] leading-relaxed text-ink-2">
              In ChatGPT: Settings, Data controls, Export data. In Claude: Settings, Privacy, Export data. Drop the .zip from the email here. It is read in this browser and never uploaded.
            </p>
            <label className={`${button} mt-4 inline-block cursor-pointer focus-within:outline-2 focus-within:outline-offset-2`}>
              <input type="file" accept=".zip,.json,application/zip,application/json" className="sr-only" onChange={(e) => load(e.target.files?.[0])} />
              {reading?.busy ? `${reading.text}…` : "Choose the export"}
            </label>
            {reading && !reading.busy && (
              <p role="alert" className="mt-3 text-[14px] leading-relaxed">
                {reading.text}
              </p>
            )}
          </div>
        )}
      </section>

      <section>
        <h2 className="flex items-baseline gap-3 font-display text-[26px]">
          <span className="text-ink-2">2</span> Paste its reply
        </h2>
        <form
          className="mt-5"
          onSubmit={(e) => {
            e.preventDefault();
            // With an export loaded, the reply is checked against it first; what passes goes through the same validator.
            const checked = history ? checkReply(reply, history.chats) : null;
            const r: ImportResult = checked
              ? checked.ok
                ? parseImport(JSON.stringify(checked.json))
                : checked
              : reply.includes('"history/v1"')
                ? { ok: false, error: "This reply is for a chat list from an export. Drop the same export in step 1, then make the card again." }
                : parseImport(reply);
            const none = history ? "None of the projects matched a chat in your export, so there is no card to make." : "None of the projects had both a date and a chat title, so there is no card to make.";
            setError(r.ok ? (r.ideas.length ? null : none) : r.error);
            setIdeas(r.ok && r.ideas.length ? r.ideas : null);
            setPick(0);
            setDropped(r.ok ? [...(checked?.ok ? checked.dropped : []), ...r.dropped] : []);
            setAssistant(r.ok ? r.assistant : null);
            setImported(
              !r.ok ? null : history ? `${history.source} export, ${history.chats.length.toLocaleString("en-US")} chats, checked in this browser` : r.assistant === "npx deployership" ? "npx deployership, your local AI history" : null,
            );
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
            Find my projects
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
              {dropped.length} {dropped.length === 1 ? "project was" : "projects were"} left out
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
            <span className="text-ink-2">3</span> Check your projects
          </h2>
          <p className="mt-2 max-w-[56ch] text-[15px] leading-relaxed text-ink-2">
            Fix anything your assistant got wrong, then pick the project to make a card for. Shipped projects get a Deployership card instead.
          </p>
          <ul className="mt-4 grid gap-3">
            {ideas.map((i, k) => (
              <li key={k} className={`rounded-2xl border p-3 ${k === pick ? "border-ink-2" : "border-line"}`}>
                <div className="flex items-center gap-3">
                  <input type="radio" name="pick" aria-label={`Make a card for ${i.title}`} checked={k === pick} onChange={() => setPick(k)} />
                  <input aria-label="Title" value={i.title} onChange={(e) => edit(k, { title: e.target.value })} className={`${field} w-full`} />
                </div>
                <div className="mt-2 flex flex-wrap items-center gap-2 pl-7 text-[13px] text-ink-2">
                  <select aria-label="Stage" value={i.stage} onChange={(e) => edit(k, { stage: e.target.value as Idea["stage"] })} className={field}>
                    {UNSHIPPED_STAGES.map((st) => (
                      <option key={st} value={st}>
                        {STAGE_LABEL[st]}
                      </option>
                    ))}
                  </select>
                  <label className="flex items-center gap-1.5">
                    <input type="checkbox" checked={i.hasCode} onChange={(e) => edit(k, { hasCode: e.target.checked })} /> Code exists
                  </label>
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
                  <button
                    type="button"
                    className="underline underline-offset-4"
                    onClick={() => {
                      setIdeas(ideas.length > 1 ? ideas.filter((_, n) => n !== k) : null);
                      setPick((p) => (p > k ? p - 1 : p >= ideas.length - 1 ? Math.max(0, ideas.length - 2) : p));
                    }}
                  >
                    Remove
                  </button>
                </div>
                <p className="mt-2 pl-7 text-[12px] text-ink-2">
                  First mentioned {i.firstMentioned} in &ldquo;{i.sourceChat}&rdquo;
                </p>
              </li>
            ))}
          </ul>
          <SaveToBoard ideas={ideas} />
        </section>
      )}

      {project && shared && (
        <section className="flex flex-col items-center">
          <Card
            data={unshippedCard(
              { ...project, title: hide ? null : project.title },
              {
                source: imported ?? `${assistant ?? "Your assistant"}, your chat history`,
                date: today,
                provenance: imported ? "Imported from history" : "Self-reported",
              },
            )}
            tier="unminted"
          />

          <div className="mt-8 w-full max-w-[60ch] rounded-2xl border border-line p-4 text-[14px] leading-relaxed">
            <h3 className="font-display text-[20px]">What a share link makes public</h3>
            <ul className="mt-2 grid list-disc gap-1 pl-5 text-ink-2">
              <li>The title: {shared.title ? `"${shared.title}"` : "hidden"}</li>
              <li>
                Stage {STAGE_LABEL[shared.stage].toLowerCase()}, code {shared.hasCode ? "exists" : "none yet"}, {shared.chats} {shared.chats === 1 ? "chat" : "chats"}
              </li>
              <li>The date it first came up: {shared.firstMentioned}</li>
              <li>The date you made the card: {today}</li>
            </ul>
            <p className="mt-2 text-ink-2">
              Never in the link: your pasted reply, the chat title, and your other projects. Anyone with the link can read the list above. It is
              encoded, not encrypted.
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
