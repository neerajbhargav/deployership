"use server";
// Remove or restore a claimed card. RLS lets only the claimant change removed_at, and nothing else.
import { revalidatePath } from "next/cache";
import { supabaseServer } from "@/lib/supabase/server";

export async function setRemoved(slug: string, removed: boolean) {
  const db = await supabaseServer();
  await db.from("claims").update({ removed_at: removed ? new Date().toISOString() : null }).eq("slug", slug);
  revalidatePath("/", "layout"); // every cached page that lists or shows this card
}
