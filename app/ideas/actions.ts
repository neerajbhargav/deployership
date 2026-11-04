"use server";
// Every write runs as the signed-in user through RLS. The database refuses anything a policy doesn't allow.
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { BOARD_STAGES, importIdeas, type BoardStage } from "@/lib/ideas";
import { supabaseConfigured, supabaseServer } from "@/lib/supabase/server";

async function signedIn(next: string) {
  if (!supabaseConfigured()) redirect("/auth/sign-in");
  const db = await supabaseServer();
  const { data } = await db.auth.getUser();
  if (!data.user) redirect(`/auth/sign-in?next=${encodeURIComponent(next)}`);
  return { db, user: data.user };
}

const text = (form: FormData, key: string, max: number) => {
  const v = String(form.get(key) ?? "").trim();
  return v ? v.slice(0, max) : null;
};
// Accepts owner/name or a github.com URL.
const repoOf = (v: string | null) => v?.replace(/^https?:\/\/(www\.)?github\.com\//i, "").replace(/\.git$|\/+$/g, "") || null;
const urlOf = (v: string | null) => (v && !/^https?:\/\//i.test(v) ? `https://${v}` : v);

export async function addIdea(form: FormData) {
  const { db } = await signedIn("/ideas");
  const title = text(form, "title", 80);
  if (!title) return;
  const { data } = await db.from("ideas").insert({ title }).select("id").single();
  redirect(data ? `/ideas/${data.id}` : "/ideas");
}

/** Save to my board, from /unshipped. The server re-checks every idea with the import validator. */
export async function saveImport(wire: string): Promise<{ saved: number; skipped: number } | { signin: true } | { error: string }> {
  if (!supabaseConfigured()) return { error: "Accounts are not set up on this server yet." };
  const db = await supabaseServer();
  const { data: auth } = await db.auth.getUser();
  if (!auth.user) return { signin: true };
  const r = importIdeas(wire);
  if (!r.ok) return { error: r.error };
  // Saving twice doesn't duplicate: an idea already on the board under the same title is skipped.
  const { data: have } = await db.from("ideas").select("title");
  const seen = new Set((have ?? []).map((i) => i.title.toLowerCase()));
  const rows = r.rows.filter((i) => !seen.has(i.title.toLowerCase()));
  if (rows.length) {
    const { error } = await db.from("ideas").insert(rows);
    if (error) return { error: "The ideas could not be saved. Try again." };
  }
  revalidatePath("/ideas");
  return { saved: rows.length, skipped: r.rows.length - rows.length };
}

export async function setStage(id: string, stage: BoardStage) {
  const { db } = await signedIn("/ideas");
  if (!(BOARD_STAGES as readonly string[]).includes(stage)) return;
  await db.from("ideas").update({ stage }).eq("id", id);
  revalidatePath("/ideas");
}

export async function updateIdea(id: string, form: FormData) {
  const { db } = await signedIn(`/ideas/${id}`);
  const stage = String(form.get("stage"));
  const { error } = await db
    .from("ideas")
    .update({
      title: text(form, "title", 80) ?? "Untitled idea",
      one_liner: text(form, "one_liner", 140),
      problem: text(form, "problem", 600),
      next_step: text(form, "next_step", 280),
      details: text(form, "details", 4000),
      has_code: form.get("has_code") === "on",
      repo: repoOf(text(form, "repo", 141)),
      live_url: urlOf(text(form, "live_url", 300)),
      ...((BOARD_STAGES as readonly string[]).includes(stage) ? { stage } : {}),
    })
    .eq("id", id);
  revalidatePath(`/ideas/${id}`);
  redirect(`/ideas/${id}?${error ? `error=${error.message.includes("repo") ? "repo" : error.message.includes("live_url") ? "url" : "save"}` : "saved=1"}`);
}

export async function setPublished(id: string, published: boolean) {
  const { db } = await signedIn(`/ideas/${id}`);
  await db.from("ideas").update({ published }).eq("id", id);
  revalidatePath(`/ideas/${id}`);
  revalidatePath(`/i/${id}`);
}

export async function setHideTitle(id: string, hide_title: boolean) {
  const { db } = await signedIn(`/ideas/${id}`);
  await db.from("ideas").update({ hide_title }).eq("id", id);
  revalidatePath(`/ideas/${id}`);
  revalidatePath(`/i/${id}`);
}

export async function deleteIdea(id: string) {
  const { db } = await signedIn("/ideas");
  await db.from("ideas").delete().eq("id", id);
  redirect("/ideas");
}

/** The deadline is the end of the chosen day, UTC. It can't move afterwards. */
export async function pledge(id: string, form: FormData) {
  const { db } = await signedIn(`/ideas/${id}`);
  const day = String(form.get("due") ?? "");
  const repo = repoOf(text(form, "repo", 141));
  const live_url = urlOf(text(form, "live_url", 300));
  const back = (q: string) => redirect(`/ideas/${id}?${q}#pledge`);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) back("error=due");
  if (!repo && !live_url) back("error=evidence");
  const { error } = await db.from("pledges").insert({ idea_id: id, due_at: `${day}T23:59:59Z`, repo, live_url });
  revalidatePath(`/ideas/${id}`);
  back(error ? `error=${error.message.includes("repo") ? "repo" : error.message.includes("live_url") ? "url" : "due"}` : "pledged=1");
}

export async function withdrawPledge(id: string) {
  const { db } = await signedIn(`/ideas/${id}`);
  await db.from("pledges").delete().eq("idea_id", id);
  revalidatePath(`/ideas/${id}`);
}
