"use server";
// "I'd use this": one per account (the primary key), never on your own idea, only on a published one (RLS).
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { supabaseConfigured, supabaseServer } from "@/lib/supabase/server";

const text = (form: FormData, key: string, max: number) => String(form.get(key) ?? "").trim().slice(0, max) || null;

export async function vote(id: string, form: FormData) {
  if (!supabaseConfigured()) redirect("/auth/sign-in");
  const db = await supabaseServer();
  const { data } = await db.auth.getUser();
  if (!data.user) redirect(`/auth/sign-in?next=/i/${id}`);
  const beta = text(form, "beta_email", 254);
  if (beta && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(beta)) redirect(`/i/${id}?error=email#interest`);
  const { error } = await db.from("votes").upsert(
    { idea_id: id, user_id: data.user.id, problem: text(form, "problem", 600), workaround: text(form, "workaround", 600), will_test: form.get("will_test") === "on", beta_email: beta },
    { onConflict: "idea_id,user_id" },
  );
  revalidatePath(`/i/${id}`);
  redirect(`/i/${id}?${error ? "error=vote" : "voted=1"}#interest`);
}

export async function withdrawVote(id: string) {
  const db = await supabaseServer();
  const { data } = await db.auth.getUser();
  if (data.user) await db.from("votes").delete().eq("idea_id", id).eq("user_id", data.user.id);
  revalidatePath(`/i/${id}`);
}
