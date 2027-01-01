import { test } from "node:test";
import assert from "node:assert/strict";

const BASE = process.env.BASE_URL;

// next/font picks these files at build time from Google's CSS, so only a running site can answer.
test("a page preloads a few Latin font files, not every slice of the Japanese family", { skip: !BASE }, async () => {
  for (const p of ["/", "/collection", "/p/handy", "/mac"]) {
    const html = await (await fetch(`${BASE}${p}`)).text();
    const files = html.match(/<link rel="preload"[^>]* as="font"/g) ?? [];
    assert.ok(files.length > 0 && files.length < 12, `${p} preloads ${files.length} font files`);
  }
});
