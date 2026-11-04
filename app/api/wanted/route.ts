// Your Mac's contribution to the Wanted board (docs/WANTED-RULES.md). Signed-in accounts only, one list each.
// The body is a pasted scan's paid-app tokens and nothing else; the paste never reaches this server.
import { NextResponse, type NextRequest } from "next/server";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { supabaseConfigured, supabaseServer } from "@/lib/supabase/server";
import { checkContribution } from "@/lib/wanted";
import { WANTED } from "@/lib/wanted.server";

const json = (body: unknown, status = 200) => NextResponse.json(body, { status, headers: { "cache-control": "no-store" } });

async function session() {
  if (!supabaseConfigured()) return null;
  const db = await supabaseServer();
  const { data } = await db.auth.getUser();
  return data.user ? { db, user: data.user } : null;
}

export async function GET() {
  const s = await session();
  if (!s) return json({ error: "Sign in first." }, 401);
  const { data } = await s.db.from("wanted_scans").select("tokens, saved_at").maybeSingle(); // RLS: only your own row
  return json(data ?? { tokens: [], saved_at: null });
}

export async function POST(request: NextRequest) {
  // JSON only: a cross-site form can't send it without a preflight, and the session cookie is SameSite=Lax.
  if (!request.headers.get("content-type")?.startsWith("application/json")) return json({ error: "Send JSON." }, 415);
  const s = await session();
  if (!s) return json({ error: "Sign in to add your Mac." }, 401);
  const check = checkContribution(await request.json().catch(() => null), WANTED);
  if (!check.ok) return json({ error: check.reason }, 400);
  // The server writes, so the allowlist above can't be skipped. A new scan replaces the account's last list.
  const { error } = await supabaseAdmin()
    .from("wanted_scans")
    .upsert({ user_id: s.user.id, tokens: check.tokens, saved_at: new Date().toISOString() }, { onConflict: "user_id" });
  if (error) {
    console.error("wanted_scans upsert failed:", error.message);
    return json({ error: "Your Mac could not be added. Try again." }, 500);
  }
  return json({ tokens: check.tokens });
}

export async function DELETE() {
  const s = await session();
  if (!s) return json({ error: "Sign in first." }, 401);
  const { error } = await s.db.from("wanted_scans").delete().eq("user_id", s.user.id);
  return error ? json({ error: "Your Mac could not be removed. Try again." }, 500) : json({ tokens: [] });
}
