"use client";
// Supabase in the browser, for reading the session. Writes go through server actions.
import { createBrowserClient } from "@supabase/ssr";

export const supabaseBrowser = () => createBrowserClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!);
