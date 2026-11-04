// Accurate mode for /unshipped: a ChatGPT or Claude data export, read in this browser. Nothing in it is uploaded.
// Unzips with the native DecompressionStream and reads only the conversation files, a slice at a time.
import { makeChats, type Chat, type Session } from "../../cli/core.mjs"; // relative, so node --test can load it

export type ExportSource = "ChatGPT" | "Claude";

type Entry = { name: string; method: number; flags: number; csize: number; offset: number };
const view = async (file: Blob, start: number, end: number) => new DataView(await file.slice(start, end).arrayBuffer());
const u64 = (v: DataView, at: number) => Number(v.getBigUint64(at, true));

async function zipEntries(file: Blob): Promise<Entry[]> {
  const tail = await view(file, Math.max(0, file.size - 65557), file.size);
  let e = tail.byteLength - 22;
  while (e >= 0 && tail.getUint32(e, true) !== 0x06054b50) e--;
  if (e < 0) throw new Error("This file isn't a zip. Drop the .zip your export email linked to, or the conversations.json inside it.");
  let count = tail.getUint16(e + 10, true);
  let size = tail.getUint32(e + 12, true);
  let start = tail.getUint32(e + 16, true);
  // ZIP64 (large exports): the real values sit in an end record that a locator just before this one points to.
  if (e >= 20 && tail.getUint32(e - 20, true) === 0x07064b50) {
    const at = u64(tail, e - 12);
    const z = await view(file, at, at + 56);
    if (z.getUint32(0, true) === 0x06064b50) [count, size, start] = [u64(z, 32), u64(z, 40), u64(z, 48)];
  }
  const cd = await view(file, start, start + size);
  const out: Entry[] = [];
  for (let p = 0; out.length < count && p + 46 <= cd.byteLength; ) {
    if (cd.getUint32(p, true) !== 0x02014b50) throw new Error("This zip's file list is damaged. Download the export again.");
    const [n, x, c] = [cd.getUint16(p + 28, true), cd.getUint16(p + 30, true), cd.getUint16(p + 32, true)];
    const usize = cd.getUint32(p + 24, true);
    let csize = cd.getUint32(p + 20, true);
    let offset = cd.getUint32(p + 42, true);
    // ZIP64 extra field (id 1): 8-byte values, in this order, for each field set to 0xFFFFFFFF.
    for (let q = p + 46 + n; q + 4 <= p + 46 + n + x; q += 4 + cd.getUint16(q + 2, true)) {
      if (cd.getUint16(q, true) !== 1) continue;
      let r = q + 4 + (usize === 0xffffffff ? 8 : 0);
      if (csize === 0xffffffff) [csize, r] = [u64(cd, r), r + 8];
      if (offset === 0xffffffff) offset = u64(cd, r);
    }
    const name = new TextDecoder().decode(new Uint8Array(cd.buffer, cd.byteOffset + p + 46, n));
    out.push({ name, method: cd.getUint16(p + 10, true), flags: cd.getUint16(p + 8, true), csize, offset });
    p += 46 + n + x + c;
  }
  return out;
}

async function entryText(file: Blob, e: Entry): Promise<string> {
  if (e.flags & 1) throw new Error("This zip is password protected.");
  const h = await view(file, e.offset, e.offset + 30);
  const start = e.offset + 30 + h.getUint16(26, true) + h.getUint16(28, true);
  const raw = file.slice(start, start + e.csize);
  if (e.method === 0) return raw.text();
  if (e.method !== 8) throw new Error(`${e.name} is compressed in a way this browser can't read. Unzip it and drop the .json file.`);
  return new Response(raw.stream().pipeThrough(new DecompressionStream("deflate-raw"))).text();
}

/** The text of every file in the zip whose name matches. */
export async function unzipText(file: Blob, match: (name: string) => boolean): Promise<{ name: string; text: string }[]> {
  const found = (await zipEntries(file)).filter((e) => !e.name.startsWith("__MACOSX/") && match(e.name));
  return Promise.all(found.map(async (e) => ({ name: e.name, text: await entryText(file, e) })));
}

const pad = (n: number) => String(n).padStart(2, "0");
// The day in this browser's time zone, like the chat list in the app.
const localDay = (ms: number) => {
  const d = new Date(ms);
  return Number.isNaN(d.getTime()) ? "" : `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};

/* eslint-disable @typescript-eslint/no-explicit-any -- export files are untyped JSON */
// ChatGPT: a tree of messages; read the branch the user ended on, oldest first. Hidden ones (custom instructions, system) are skipped.
function chatgpt(c: any): Session {
  const map = c.mapping && typeof c.mapping === "object" ? c.mapping : {};
  const branch: any[] = [];
  for (let id = c.current_node, guard = 0; typeof id === "string" && Object.hasOwn(map, id) && guard < 1e5; id = map[id]?.parent, guard++) branch.unshift(map[id]?.message);
  const messages = (branch.length ? branch : Object.values(map).map((n: any) => n?.message))
    .filter((m) => m?.author?.role === "user" && !m.metadata?.is_visually_hidden_from_conversation && Array.isArray(m.content?.parts))
    .map((m) => m.content.parts.filter((p: unknown) => typeof p === "string").join("\n"));
  return { date: localDay(Number(c.create_time) * 1000), title: c.title, messages };
}

function claude(c: any): Session {
  const messages = (Array.isArray(c.chat_messages) ? c.chat_messages : [])
    .filter((m: any) => m?.sender === "human")
    .map((m: any) => (typeof m.text === "string" && m.text ? m.text : (Array.isArray(m.content) ? m.content : []).filter((b: any) => b?.type === "text").map((b: any) => b.text).join("\n")));
  return { date: localDay(Date.parse(c.created_at)), title: c.name, messages };
}

/** Reads a ChatGPT or Claude export (.zip, or the conversations.json from inside it) into a numbered chat list. */
export async function readExport(file: Blob & { name?: string }): Promise<{ source: ExportSource; chats: Chat[] }> {
  const head = new TextDecoder().decode(await file.slice(0, 64).arrayBuffer()).trimStart();
  const texts = head.startsWith("[") || head.startsWith("{")
    ? [await file.text()]
    : (await unzipText(file, (n) => /(^|\/)conversations(-\d+)?\.json$/.test(n))).map((f) => f.text);
  if (!texts.length) throw new Error("No conversations.json in this zip. Drop the export from ChatGPT or Claude.");
  let all: any[];
  try {
    all = texts.flatMap((t) => JSON.parse(t));
  } catch {
    throw new Error("conversations.json doesn't parse. Download the export again.");
  }
  const first = all.find((c) => c && typeof c === "object");
  const source: ExportSource | null = first?.mapping ? "ChatGPT" : first?.chat_messages ? "Claude" : null;
  if (!source) throw new Error("This doesn't look like a ChatGPT or Claude export.");
  return { source, chats: makeChats(all.filter((c) => c && typeof c === "object").map(source === "ChatGPT" ? chatgpt : claude)) };
}
