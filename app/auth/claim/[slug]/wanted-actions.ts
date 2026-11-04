"use server";
// The claimant's Bounty claimed link and market value. Each action checks the session; the database checks the rest.
import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { loadCard } from "@/lib/cards.server";
import { OSI } from "@/lib/proof";
import { deleteMarketValue, rereadRevenue, saveKey, setScenario } from "@/lib/revenue.server";
import { supabaseServer } from "@/lib/supabase/server";

async function signedIn() {
  const db = await supabaseServer();
  const { data } = await db.auth.getUser();
  return data.user ? { db, id: data.user.id } : null;
}

// One short-lived line for the page to show after the action. Never holds a key or a number.
async function note(slug: string, part: "bounty" | "market", text: string) {
  (await cookies()).set(`claim_${part}`, text, { path: `/auth/claim/${slug}`, maxAge: 30, httpOnly: true, sameSite: "lax" });
  revalidatePath(`/auth/claim/${slug}`);
}

export async function linkBounty(slug: string, form: FormData) {
  const s = await signedIn();
  if (!s) return note(slug, "bounty", "Sign in again, then link.");
  const card = loadCard(slug);
  if (!card || !OSI.test(card.facts.license.value ?? "")) return note(slug, "bounty", "Bounty claimed needs an open-source (OSI) license on the card.");
  // RLS checks the rest: your live claim, and a Wanted card on the board right now.
  const { error } = await s.db.from("bounty_links").insert({ slug, wanted_token: String(form.get("token") ?? "") });
  return note(slug, "bounty", error ? "Not linked. Pick a Wanted card that is on the board." : "Linked.");
}

export async function unlinkBounty(slug: string) {
  const s = await signedIn();
  if (s) await s.db.from("bounty_links").delete().eq("slug", slug);
  return note(slug, "bounty", "Unlinked.");
}

export async function addStripeKey(slug: string, form: FormData) {
  const s = await signedIn();
  const r = s ? await saveKey(slug, s.id, String(form.get("key") ?? "")) : { note: "Sign in again, then add the key." };
  return note(slug, "market", r.note);
}

export async function readAgain(slug: string) {
  const s = await signedIn();
  return note(slug, "market", s ? (await rereadRevenue(slug, s.id)).note : "Sign in again.");
}

export async function saveScenario(slug: string, form: FormData) {
  const s = await signedIn();
  const raw = String(form.get("multiple") ?? "").trim();
  const multiple = raw === "" ? null : Number(raw);
  if (multiple !== null && Number.isNaN(multiple)) return note(slug, "market", "The multiple must be a number, like 2.5.");
  return note(slug, "market", s ? (await setScenario(slug, s.id, multiple, form.get("shown") === "on")).note : "Sign in again.");
}

export async function deleteMarket(slug: string) {
  const s = await signedIn();
  return note(slug, "market", s ? (await deleteMarketValue(slug, s.id)).note : "Sign in again.");
}
