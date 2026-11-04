// Records a claim after GitHub confirms the login owns the card's repo or is an admin on it. Server only.
import { loadCard } from "@/lib/cards.server";
import { verifyClaim } from "@/lib/claims";
import { supabaseAdmin } from "@/lib/supabase/admin";

export async function claimCard(slug: string, githubToken: string, userId: string): Promise<{ ok: true } | { ok: false; reason: string }> {
  const card = loadCard(slug);
  if (!card) return { ok: false, reason: "There is no card with that name." };
  const check = await verifyClaim(card.repo, githubToken);
  if (!check.ok) return check;
  const db = supabaseAdmin();
  const { data: existing } = await db.from("claims").select("user_id").eq("slug", slug).maybeSingle();
  if (existing?.user_id && existing.user_id !== userId)
    return { ok: false, reason: "Another account already claimed this card. Open a GitHub issue if that is wrong." };
  const { error } = await db.from("claims").upsert(
    { slug, user_id: userId, github_login: check.login, repo: card.repo, permission: check.permission, source_url: check.source_url, checked_at: new Date().toISOString() },
    { onConflict: "slug" },
  );
  return error ? { ok: false, reason: "The claim could not be saved. Try again." } : { ok: true };
}
