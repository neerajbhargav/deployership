// Start GitHub sign-in. A claim always signs in again, so the callback has a fresh GitHub token to check the repo with.
import { NextResponse, type NextRequest } from "next/server";
import { safeNext } from "@/lib/ideas";
import { supabaseConfigured, supabaseServer } from "@/lib/supabase/server";

export async function POST(request: NextRequest) {
  // Accounts are off until Supabase is configured (docs/SUPABASE.md); the sign-in page says so instead of a 500.
  if (!supabaseConfigured()) return NextResponse.redirect(new URL("/auth/sign-in", request.nextUrl.origin), 303);
  const form = await request.formData();
  const origin = request.nextUrl.origin;
  const next = safeNext(String(form.get("next") ?? ""), origin);
  const claim = String(form.get("claim") ?? "");
  const back = new URL(`/auth/callback?next=${encodeURIComponent(next)}`, origin);
  if (/^[a-z0-9][a-z0-9-]*$/.test(claim)) back.searchParams.set("claim", claim);
  const { data, error } = await (await supabaseServer()).auth.signInWithOAuth({ provider: "github", options: { redirectTo: back.href } });
  if (error || !data.url) return NextResponse.redirect(new URL(`/auth/sign-in?error=github&next=${encodeURIComponent(next)}`, origin), 303);
  return NextResponse.redirect(data.url, 303);
}
