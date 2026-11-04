// Lazy pledge evaluation: the first read after the deadline checks the evidence and stores the outcome. No cron.
import { lookup } from "node:dns/promises";
import { evaluatePledge, isDue, type Pledge } from "@/lib/pledges";
import { supabaseAdmin } from "@/lib/supabase/admin";

const resolve = async (host: string) => (await lookup(host, { all: true })).map((a) => a.address);

export async function resolvePledge(ideaId: string, p: Pledge, now = new Date()): Promise<Pledge> {
  if (!isDue(p, now)) return p;
  const r = await evaluatePledge(p, { now, fetch, resolve, githubToken: process.env.GITHUB_TOKEN });
  if (!r.outcome) return { ...p, evidence: r.evidence }; // GitHub could not answer: show what was read, decide on a later read
  const done = { outcome: r.outcome, evidence: r.evidence, evaluated_at: now.toISOString() };
  // First writer wins, so two readers at the deadline can't store two different outcomes.
  const { data } = await supabaseAdmin().from("pledges").update(done).eq("idea_id", ideaId).is("outcome", null).select("outcome, evidence, evaluated_at").maybeSingle();
  if (data) return { ...p, ...done };
  const { data: stored } = await supabaseAdmin().from("pledges").select("outcome, evidence, evaluated_at").eq("idea_id", ideaId).maybeSingle();
  return { ...p, ...(stored ?? done) };
}
