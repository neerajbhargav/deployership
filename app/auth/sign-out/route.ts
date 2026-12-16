import { NextResponse, type NextRequest } from "next/server";
import { supabaseConfigured, supabaseServer } from "@/lib/supabase/server";

export async function POST(request: NextRequest) {
  // Accounts are off until Supabase is configured (docs/SUPABASE.md); the sign-in page says so instead of a 500.
  if (!supabaseConfigured()) return NextResponse.redirect(new URL("/auth/sign-in", request.nextUrl.origin), 303);
  await (await supabaseServer()).auth.signOut();
  return NextResponse.redirect(new URL("/", request.nextUrl.origin), 303);
}
