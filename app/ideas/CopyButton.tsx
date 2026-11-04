"use client";

import { useState } from "react";
import { btn } from "@/app/ideas/ui";

/** Copies `text`, or this site's URL for `path`. Says so when the browser blocks the clipboard. */
export default function CopyButton({ text, path, label }: { text?: string; path?: string; label: string }) {
  const [state, setState] = useState<"" | "copied" | "failed">("");
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text ?? `${location.origin}${path}`);
      setState("copied");
    } catch {
      setState("failed");
    }
    setTimeout(() => setState(""), 3000);
  };
  return (
    <button type="button" className={btn} onClick={copy}>
      {state === "copied" ? "Copied" : state === "failed" ? "Copy blocked, select the text" : label}
    </button>
  );
}

/** Share on X for a page on this site. The URL needs the origin, so it is built in the browser. */
export function ShareOnX({ path, text }: { path: string; text: string }) {
  return (
    <button
      type="button"
      className={btn}
      onClick={() => window.open(`https://twitter.com/intent/tweet?text=${encodeURIComponent(text)}&url=${encodeURIComponent(location.origin + path)}`, "_blank", "noreferrer")}
    >
      Share on X
    </button>
  );
}
