// Claim and remove a shipped card. Claiming needs GitHub: the signed-in login must own the repo or have admin on it.
// The check uses the user's own GitHub token from the sign-in, so private org permissions count too.
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

export type ClaimCheck =
  | { ok: true; login: string; permission: "owner" | "admin"; source_url: string }
  | { ok: false; reason: string };

export async function verifyClaim(repo: string, token: string, f: typeof fetch = fetch): Promise<ClaimCheck> {
  if (!token) return { ok: false, reason: "Sign in with GitHub again, then claim." };
  if (!/^[A-Za-z0-9-]{1,39}\/[A-Za-z0-9._-]{1,100}$/.test(repo)) return { ok: false, reason: "This card has no GitHub repo to check." };
  const headers = { accept: "application/vnd.github+json", authorization: `Bearer ${token}`, "user-agent": "deployership" };
  const get = async (url: string) => {
    try {
      const r = await f(url, { headers, signal: AbortSignal.timeout(10_000) });
      return r.ok ? ((await r.json()) as Record<string, unknown>) : null;
    } catch {
      return null;
    }
  };
  const source_url = `https://api.github.com/repos/${repo}`;
  const [user, info] = await Promise.all([get("https://api.github.com/user"), get(source_url)]);
  const login = typeof user?.login === "string" ? user.login : null;
  if (!login) return { ok: false, reason: "GitHub did not say who you are. Sign in with GitHub again." };
  if (!info) return { ok: false, reason: `GitHub could not find ${repo} for @${login}.` };
  const owner = (info.owner as { login?: string } | undefined)?.login ?? "";
  if (owner.toLowerCase() === login.toLowerCase()) return { ok: true, login, permission: "owner", source_url };
  if ((info.permissions as { admin?: boolean } | undefined)?.admin === true) return { ok: true, login, permission: "admin", source_url };
  return { ok: false, reason: `@${login} is not the owner or an admin of ${repo}.` };
}

let anon: SupabaseClient | null = null;

/** Slugs whose builder removed the card. Empty when Supabase is not configured. */
export async function removedSlugs(): Promise<Set<string>> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return new Set();
  anon ??= createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data, error } = await anon.rpc("removed_cards");
  if (error) {
    console.error("removed_cards failed:", error.message);
    // In production a removal must never be undone by an outage: throwing makes Next keep the last good page
    // (ISR) or fail the build, instead of publishing a card its builder removed. Locally it fails open so the
    // site still runs without the database. REMOVALS_STRICT=1 turns the strict mode on anywhere.
    if (process.env.VERCEL || process.env.REMOVALS_STRICT === "1") throw new Error("The removed-cards list could not be read.");
  }
  return new Set((data as string[] | null) ?? []);
}

/** Call this before showing any shipped card, badge or share image. A removal is honored on the next request. */
export const isRemoved = async (slug: string) => (await removedSlugs()).has(slug);
