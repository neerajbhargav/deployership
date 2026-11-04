// Email magic link. A plain form post, so it works without JavaScript.
import { NextResponse, type NextRequest } from "next/server";
import { safeNext } from "@/lib/ideas";
import { supabaseServer } from "@/lib/supabase/server";

export async function POST(request: NextRequest) {
  const form = await request.formData();
  const origin = request.nextUrl.origin;
  const email = String(form.get("email") ?? "").trim();
  const next = safeNext(String(form.get("next") ?? ""), origin);
  const back = (q: string) => NextResponse.redirect(new URL(`/auth/sign-in?${q}&next=${encodeURIComponent(next)}`, origin), 303);
  if (email.length > 254 || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return back("error=email");
  // The email template builds the link from this: /auth/confirm?token_hash=…&next=<this URL> (supabase/templates/magic_link.html).
  const { error } = await (await supabaseServer()).auth.signInWithOtp({ email, options: { emailRedirectTo: `${origin}${next}` } });
  if (error) return back(error.status === 429 ? "error=rate" : "error=send");
  return back("sent=1");
}
