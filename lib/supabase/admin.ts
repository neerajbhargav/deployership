// Service role: bypasses RLS. Server only, and only for writes the client must never make itself:
// a pledge outcome read from evidence, and a claim checked against GitHub.
import { createClient } from "@supabase/supabase-js";

export function supabaseAdmin() {
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!key) throw new Error("SUPABASE_SERVICE_ROLE_KEY is not set (docs/SUPABASE.md).");
  return createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, key, { auth: { persistSession: false, autoRefreshToken: false } });
}
