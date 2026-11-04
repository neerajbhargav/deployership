// AES-256-GCM for secrets at rest (a builder's Stripe restricted key). Server only: node:crypto and a server env secret.
// Sealed form: "v1.<iv>.<tag>.<ciphertext>", base64url. The row binding (user and card) is authenticated data, so a
// sealed key copied onto another row fails to open.
import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";

/** The 32-byte key from REVENUE_KEY_SECRET (base64). Make one with: openssl rand -base64 32 */
export function secretKey(env = process.env.REVENUE_KEY_SECRET): Buffer {
  const key = Buffer.from(env ?? "", "base64");
  if (key.length !== 32) throw new Error("REVENUE_KEY_SECRET must be 32 random bytes, base64 (openssl rand -base64 32).");
  return key;
}

export function encrypt(plain: string, aad: string, key: Buffer): string {
  const iv = randomBytes(12);
  const c = createCipheriv("aes-256-gcm", key, iv).setAAD(Buffer.from(aad));
  const ct = Buffer.concat([c.update(plain, "utf8"), c.final()]);
  return ["v1", iv, c.getAuthTag(), ct].map((x) => (typeof x === "string" ? x : x.toString("base64url"))).join(".");
}

export function decrypt(sealed: string, aad: string, key: Buffer): string {
  const [v, iv, tag, ct] = sealed.split(".");
  if (v !== "v1" || !iv || !tag || !ct) throw new Error("Not a sealed value.");
  const d = createDecipheriv("aes-256-gcm", key, Buffer.from(iv, "base64url"), { authTagLength: 16 }).setAAD(Buffer.from(aad));
  d.setAuthTag(Buffer.from(tag, "base64url"));
  return Buffer.concat([d.update(Buffer.from(ct, "base64url")), d.final()]).toString("utf8");
}
