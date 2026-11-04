#!/usr/bin/env node
// Tilt video for X (docs/SHARE-PIPELINE.md section 3): the installed Chrome renders /render/<slug> one frame at a time,
// ffmpeg encodes H.264 High, yuv420p, closed GOPs, no audio. Then ffprobe checks the file against X's limits.
//   npm run build && npx next start -p 3113        (in another terminal)
//   node scripts/mint.mjs handy --out ~/Desktop/handy-tilt.mp4 [--seconds 6] [--size 720] [--theme light|dark] [--base http://localhost:3113]
import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { chromium } from "playwright-core";

const argv = process.argv.slice(2);
const opt = (name, fallback) => (argv.includes(`--${name}`) ? argv[argv.indexOf(`--${name}`) + 1] : fallback);
const slug = argv[0];
if (!slug || slug.startsWith("--")) {
  console.error("Usage: node scripts/mint.mjs <slug> [--out file.mp4] [--seconds 6] [--size 720] [--theme light|dark] [--base http://localhost:3113]");
  process.exit(1);
}
const base = opt("base", "http://localhost:3113");
const out = resolve(opt("out", `${slug}-tilt.mp4`));
const seconds = Number(opt("seconds", "6"));
const size = Number(opt("size", "720")); // 720x720: inside X's 1280x1024 cap on any account
const fps = 30;
const theme = opt("theme", "light");
if (!(seconds >= 5 && seconds <= 8) || !(size >= 32 && size <= 1024)) throw new Error("--seconds must be 5 to 8 and --size 32 to 1024.");

const page_ = `${base}/render/${slug}`;
const ping = await fetch(page_).catch(() => null);
if (!ping?.ok) throw new Error(`${page_} did not answer${ping ? ` (HTTP ${ping.status})` : ""}. Start the app first: npx next start -p 3113`);

const frames = mkdtempSync(join(tmpdir(), "deployership-mint-"));
const browser = await chromium.launch({ channel: "chrome" }); // the installed Chrome; nothing is downloaded
try {
  const page = await browser.newPage({ viewport: { width: size, height: size }, deviceScaleFactor: 2, colorScheme: theme, reducedMotion: "no-preference" });
  await page.goto(page_, { waitUntil: "networkidle" });
  await page.waitForFunction(() => document.documentElement.dataset.ready !== undefined && typeof window.__setTime === "function");
  const total = Math.round(seconds * fps);
  for (let i = 0; i < total; i++) {
    // Frame `total` would equal frame 0, so the loop closes without a repeated frame.
    await page.evaluate(([ms, period]) => window.__setTime(ms, period), [(i * 1000) / fps, seconds * 1000]);
    await page.screenshot({ path: join(frames, `${String(i).padStart(4, "0")}.png`) });
  }
} finally {
  await browser.close();
}

// Rendered at 2x, scaled down here for clean edges on the engraving.
execFileSync("ffmpeg", [
  "-y", "-loglevel", "error", "-framerate", String(fps), "-i", join(frames, "%04d.png"),
  "-vf", `scale=${size}:${size}:flags=lanczos`, "-c:v", "libx264", "-profile:v", "high", "-pix_fmt", "yuv420p",
  "-crf", "16", "-preset", "slow", "-g", String(fps), "-keyint_min", String(fps), "-sc_threshold", "0",
  "-movflags", "+faststart", "-an", out,
], { stdio: "inherit" });
rmSync(frames, { recursive: true, force: true });

// The check: X's hard rules (H.264, yuv420p, ≤ 60 fps, ≤ 1280x1024, ≥ 0.5 s) and our 5 to 8 seconds.
const probe = JSON.parse(execFileSync("ffprobe", ["-v", "error", "-print_format", "json", "-show_format", "-show_streams", out], { encoding: "utf8" }));
const v = probe.streams.find((s) => s.codec_type === "video");
const duration = Number(probe.format.duration);
const [num, den] = v.r_frame_rate.split("/").map(Number);
const problems = [
  v.codec_name !== "h264" && `codec ${v.codec_name}`,
  v.pix_fmt !== "yuv420p" && `pixel format ${v.pix_fmt}`,
  (v.width > 1280 || v.height > 1024) && `size ${v.width}x${v.height}`,
  num / den > 60 && `frame rate ${v.r_frame_rate}`,
  !(duration >= 5 && duration <= 8.05) && `duration ${duration}s`,
  probe.streams.some((s) => s.codec_type === "audio") && "has audio",
].filter(Boolean);
const mb = (statSync(out).size / 1e6).toFixed(2);
console.log(`${out}: ${v.width}x${v.height}, ${duration.toFixed(2)} s, ${v.r_frame_rate} fps, ${v.codec_name} ${v.profile} ${v.pix_fmt}, ${mb} MB, ${Math.round(probe.format.bit_rate / 1000)} kbps`);
if (problems.length) {
  console.error(`Not ready for X: ${problems.join(", ")}`);
  process.exit(1);
}
