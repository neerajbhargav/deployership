import { test } from "node:test";
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { decrypt, encrypt, secretKey } from "../lib/crypto.ts";

const key = randomBytes(32);
const plain = "rk_live_51ExampleOnlyNotARealKey0000";

test("a sealed key opens only with the same secret and the same row binding", () => {
  const sealed = encrypt(plain, "user-1:handy", key);
  assert.match(sealed, /^v1\.[\w-]+\.[\w-]+\.[\w-]+$/);
  assert.equal(sealed.includes(plain), false);
  assert.notEqual(encrypt(plain, "user-1:handy", key), sealed, "a fresh IV every time");
  assert.equal(decrypt(sealed, "user-1:handy", key), plain);

  assert.throws(() => decrypt(sealed, "user-2:handy", key), "moved to another row");
  assert.throws(() => decrypt(sealed, "user-1:handy", randomBytes(32)), "another secret");
  const [v, iv, tag, ct] = sealed.split(".");
  const flipped = Buffer.from(ct, "base64url");
  flipped[0] ^= 1;
  assert.throws(() => decrypt([v, iv, tag, flipped.toString("base64url")].join("."), "user-1:handy", key), "tampered");
});

test("the server secret must be 32 random bytes, base64", () => {
  assert.equal(secretKey(randomBytes(32).toString("base64")).length, 32);
  assert.throws(() => secretKey(undefined));
  assert.throws(() => secretKey(randomBytes(16).toString("base64")));
});

test("a shortened auth tag is refused", () => {
  const [v, iv, tag, ct] = encrypt(plain, "a", key).split(".");
  const short = Buffer.from(tag, "base64url").subarray(0, 4).toString("base64url");
  assert.throws(() => decrypt([v, iv, short, ct].join("."), "a", key));
});
