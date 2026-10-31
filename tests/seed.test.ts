import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { material, sha256 } from "../lib/seed.ts";

test("sha256 matches node:crypto", () => {
  for (const s of ["", "handy", "stats", "a".repeat(55), "a".repeat(56), "a".repeat(64), "é漢字🙂", "x".repeat(1000)]) {
    assert.equal(sha256(s), createHash("sha256").update(s).digest("hex"), JSON.stringify(s.slice(0, 20)));
  }
});

test("material is stable per slug and differs across slugs", () => {
  assert.deepEqual(material("handy"), material("handy"));
  assert.notEqual(material("handy").serial, material("stats").serial);
  assert.match(material("handy").rosette, /^M-?[\d.]+ -?[\d.]+L.*Z$/);
});
