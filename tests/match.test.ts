import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { matchApps, parseScan, type CaskIndex } from "../lib/match.ts";

const fixture = (f: string) => readFileSync(new URL(`./fixtures/${f}`, import.meta.url), "utf8");
const index = JSON.parse(readFileSync(new URL("../data/cask-index.json", import.meta.url), "utf8")) as CaskIndex;

// The fixture is a made-up Mac (tests/fixtures/system-profiler.*), never a real scan.
const THIRD_PARTY = ["Firefox", "Thorium Browser", "Telegram", "Maccy", "Stats", "Handy Dictation", "LuLu", "KnockKnock", "Hidden Bar", "CleanShot X", "Amphetamine", "Acme Notes"];

test("a -json paste keeps third-party apps in the Applications folders, once each", () => {
  const r = parseScan(fixture("system-profiler.json"));
  assert.equal(r.ok, true);
  if (!r.ok) return;
  assert.deepEqual(r.apps.map((a) => a.file), THIRD_PARTY);
  assert.equal(r.read, 19);
});

test("the plain text paste reads the same apps as the -json paste", () => {
  const text = parseScan(fixture("system-profiler.txt"));
  const json = parseScan(fixture("system-profiler.json"));
  assert.deepEqual(text, json);
});

test("apps match by installed name, then by bundle name, with the most-installed cask winning a shared name", () => {
  const r = parseScan(fixture("system-profiler.json"));
  if (!r.ok) throw new Error(r.error);
  const got = Object.fromEntries(matchApps(r.apps, index).map((m) => [m.app.file, m.cask?.token ?? null]));
  assert.deepEqual(got, {
    Firefox: "firefox", // also installed by firefox@esr, firefox@beta, firefox@cn
    "Thorium Browser": "alex313031-thorium", // the cask renames Thorium.app ({target})
    Telegram: "telegram", // telegram-desktop's bundle was called Telegram.app before its rename; the installed name wins
    Maccy: "maccy",
    Stats: "stats",
    "Handy Dictation": "handy", // file renamed; the bundle name still matches
    LuLu: "lulu",
    KnockKnock: "knockknock",
    "Hidden Bar": "hiddenbar",
    "CleanShot X": "cleanshot",
    Amphetamine: null, // App Store app with no cask
    "Acme Notes": null,
  });
  assert.equal(r.apps.find((a) => a.file === "Amphetamine")?.appStore, true);
});

test("pastes that are not a scan get a clear error, never a crash", () => {
  for (const bad of ["", "hello", "{", '{"SPApplicationsDataType": 3}', '{"__proto__": {"SPApplicationsDataType": []}}', "[1,2]"]) {
    const r = parseScan(bad);
    assert.equal(r.ok, false, bad);
    if (!r.ok) assert.match(r.error, /system_profiler/);
  }
});

test("an app is checked when its cask links a GitHub repo, by download URL or homepage", () => {
  const r = parseScan(fixture("system-profiler.json"));
  if (!r.ok) throw new Error(r.error);
  const repo = Object.fromEntries(matchApps(r.apps, index).map((m) => [m.app.file, m.github?.repo ?? null]));
  assert.equal(repo["Thorium Browser"], "Alex313031/Thorium-MacOS"); // outside the 350 Series 1 candidates; found from its download URL
  assert.equal(repo.Maccy, "p0deje/Maccy");
  for (const app of ["Firefox", "Telegram", "CleanShot X"]) assert.equal(repo[app], null, app); // their casks link no GitHub repo
});
