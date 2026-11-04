"use client";

import { useEffect, useState } from "react";

// Shown only when the embed page is opened directly, not inside someone's frame: the snippet to copy.
export default function EmbedCode({ slug, name }: { slug: string; name: string }) {
  const [origin, setOrigin] = useState<string | null>(null);
  const [copied, setCopied] = useState("");

  useEffect(() => {
    if (window.self !== window.top) return;
    document.documentElement.dataset.top = "";
    setOrigin(window.location.origin);
  }, []);
  if (!origin) return null;

  const code = `<iframe src="${origin}/embed/${slug}" width="480" height="370" style="border:0;max-width:100%" loading="lazy" title="${name} on Deployership"></iframe>`;
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied("Copied");
    } catch {
      setCopied("This browser blocked copying. Select the text and copy it.");
    }
    setTimeout(() => setCopied(""), 3000);
  };

  return (
    <section className="mt-14 w-full max-w-[60ch] text-ink">
      <h1 className="font-display text-[26px]">Embed this card</h1>
      <p className="mt-2 text-[15px] leading-relaxed text-ink-2">Paste this where your site takes HTML. The card stays live: tilt it, or tap it for the receipts.</p>
      <pre className="mt-4 overflow-auto whitespace-pre-wrap [overflow-wrap:anywhere] rounded-2xl border border-line p-4 font-mono text-[12.5px] leading-relaxed text-ink-2">{code}</pre>
      <div className="mt-4 flex items-center gap-3">
        <button type="button" onClick={copy} className="rounded-full border border-line px-4 py-2 text-[14px] transition-colors hover:border-ink-2 focus-visible:outline-2 focus-visible:outline-offset-2">
          Copy code
        </button>
        <span role="status" className="text-[13px] text-ink-2">
          {copied}
        </span>
      </div>
    </section>
  );
}
