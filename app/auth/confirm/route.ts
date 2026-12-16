// The magic link lands here with a token hash. Works in any browser, not only the one that asked.
import type { EmailOtpType } from "@supabase/supabase-js";
import { NextResponse, type NextRequest } from "next/server";
import { safeNext } from "@/lib/ideas";
import { supabaseConfigured, supabaseServer } from "@/lib/supabase/server";

export async function GET(request: NextRequest) {
  // Accounts are off until Supabase is configured (docs/SUPABASE.md); the sign-in page says so instead of a 500.
  if (!supabaseConfigured()) return NextResponse.redirect(new URL("/auth/sign-in", request.nextUrl.origin), 303);
  const q = request.nextUrl.searchParams;
  const origin = request.nextUrl.origin;
  const tokenHash = q.get("token_hash");
  const type = q.get("type") as EmailOtpType | null;
  const next = safeNext(q.get("next"), origin);
  if (tokenHash && type) {
    const { error } = await (await supabaseServer()).auth.verifyOtp({ type, token_hash: tokenHash });
    if (!error) return NextResponse.redirect(new URL(next, origin), 303);
  }
  return NextResponse.redirect(new URL(`/auth/sign-in?error=link&next=${encodeURIComponent(next)}`, origin), 303);
}
