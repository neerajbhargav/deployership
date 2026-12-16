// GitHub sends people back here. Exchange the code for a session; for a claim, check the repo with the user's GitHub token now,
// because Supabase does not keep that token after this response.
import { NextResponse, type NextRequest } from "next/server";
import { claimCard } from "@/lib/claims.server";
import { safeNext } from "@/lib/ideas";
import { supabaseConfigured, supabaseServer } from "@/lib/supabase/server";

export async function GET(request: NextRequest) {
  // Accounts are off until Supabase is configured (docs/SUPABASE.md); the sign-in page says so instead of a 500.
  if (!supabaseConfigured()) return NextResponse.redirect(new URL("/auth/sign-in", request.nextUrl.origin), 303);
  const q = request.nextUrl.searchParams;
  const origin = request.nextUrl.origin;
  const next = safeNext(q.get("next"), origin);
  const claim = q.get("claim");
  const code = q.get("code");
  const supabase = await supabaseServer();
  const { data, error } = code ? await supabase.auth.exchangeCodeForSession(code) : { data: null, error: true };
  if (error || !data?.session) return NextResponse.redirect(new URL(`/auth/sign-in?error=github&next=${encodeURIComponent(next)}`, origin), 303);

  if (claim && /^[a-z0-9][a-z0-9-]*$/.test(claim)) {
    const result = await claimCard(claim, data.session.provider_token ?? "", data.session.user.id);
    const res = NextResponse.redirect(new URL(`/auth/claim/${claim}`, origin), 303);
    // The outcome rides in a short cookie, not the URL, so a GitHub login never sits in history or logs.
    res.cookies.set("claim_result", result.ok ? "ok" : result.reason, { path: `/auth/claim/${claim}`, maxAge: 60, httpOnly: true, sameSite: "lax" });
    return res;
  }
  return NextResponse.redirect(new URL(next, origin), 303);
}
