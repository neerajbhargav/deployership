// Store, re-read and delete a builder's market value. Server only. The restricted key is sealed with lib/crypto.ts
// before it is written, opened only here to call Stripe, and never returned, logged or sent to a browser.
import { decrypt, encrypt, secretKey } from "./crypto.ts"; // relative, so the database tests can load it
import { checkStripeKey, readRevenue } from "./revenue.ts";
import { supabaseAdmin } from "./supabase/admin.ts";

type Result = { ok: true; note: string } | { ok: false; note: string };
const bind = (userId: string, slug: string) => `${userId}:${slug}`; // the row a sealed key belongs to

/** The signed-in user still holds the claim on this card. Read with the admin client, matched on user and slug. */
export async function holdsClaim(slug: string, userId: string) {
  const { data } = await supabaseAdmin().from("claims").select("slug").eq("slug", slug).eq("user_id", userId).is("removed_at", null).maybeSingle();
  return Boolean(data);
}

function secret(): Buffer | null {
  try {
    return secretKey();
  } catch {
    return null;
  }
}
export const marketValueAvailable = () => secret() !== null;

export async function saveKey(slug: string, userId: string, raw: string, f: typeof fetch = fetch): Promise<Result> {
  const s = secret();
  if (!s) return { ok: false, note: "Market value isn't set up on this server yet." };
  if (!(await holdsClaim(slug, userId))) return { ok: false, note: "Only the builder who claimed this card can add a key." };
  const key = checkStripeKey(raw);
  if (!key.ok) return { ok: false, note: key.reason };
  const read = await readRevenue(key.key, new Date(), f);
  if (!read.ok) return { ok: false, note: `${read.reason} The key was not stored.` };
  const { error } = await supabaseAdmin()
    .from("market_values")
    .upsert(
      { slug, user_id: userId, key_ciphertext: encrypt(key.key, bind(userId, slug), s), revenue: read.revenue, period_start: read.period_start, period_end: read.period_end, read_at: read.read_at },
      { onConflict: "slug" },
    );
  if (error) console.error("market_values upsert failed:", error.code);
  return error ? { ok: false, note: "The read worked but could not be saved. Nothing was stored." } : { ok: true, note: "Read. The key is stored encrypted." };
}

export async function rereadRevenue(slug: string, userId: string, f: typeof fetch = fetch): Promise<Result> {
  const s = secret();
  if (!s || !(await holdsClaim(slug, userId))) return { ok: false, note: "Only the builder who claimed this card can read again." };
  const db = supabaseAdmin();
  const { data } = await db.from("market_values").select("key_ciphertext").eq("slug", slug).eq("user_id", userId).maybeSingle();
  if (!data) return { ok: false, note: "No key is stored for this card." };
  let key: string;
  try {
    key = decrypt(data.key_ciphertext, bind(userId, slug), s);
  } catch {
    return { ok: false, note: "The stored key can't be opened. Delete it and add a new one." };
  }
  const read = await readRevenue(key, new Date(), f);
  if (!read.ok) return { ok: false, note: `${read.reason} The last read is kept.` };
  await db.from("market_values").update({ revenue: read.revenue, period_start: read.period_start, period_end: read.period_end, read_at: read.read_at }).eq("slug", slug).eq("user_id", userId);
  return { ok: true, note: "Read again." };
}

/** The builder's own multiple (or none) and whether the card shows the scenario. */
export async function setScenario(slug: string, userId: string, multiple: number | null, shown: boolean): Promise<Result> {
  if (multiple !== null && !(multiple > 0 && multiple <= 50)) return { ok: false, note: "Use a multiple above 0 and up to 50, or leave it empty." };
  if (!(await holdsClaim(slug, userId))) return { ok: false, note: "Only the builder who claimed this card can change this." };
  const { error } = await supabaseAdmin().from("market_values").update({ multiple, shown }).eq("slug", slug).eq("user_id", userId);
  return error ? { ok: false, note: "Not saved. Try again." } : { ok: true, note: "Saved." };
}

/** One row holds the key and every number, so one delete removes them all at once. */
export async function deleteMarketValue(slug: string, userId: string): Promise<Result> {
  const { error } = await supabaseAdmin().from("market_values").delete().eq("slug", slug).eq("user_id", userId);
  return error ? { ok: false, note: "Not deleted. Try again." } : { ok: true, note: "Deleted: the key and every number." };
}
