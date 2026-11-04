import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import Card from "@/components/Card";
import SiteHeader from "@/app/auth/SiteHeader";
import { deleteIdea, pledge, setHideTitle, setPublished, updateIdea, withdrawPledge } from "@/app/ideas/actions";
import CopyButton, { ShareOnX } from "@/app/ideas/CopyButton";
import { btn, field, label, link, primary } from "@/app/ideas/ui";
import { BOARD_LABEL, BOARD_STAGES, buildBrief, ideaCard, interestLine, ownerPreview, PROVENANCE, starterPrompt, type IdeaRow } from "@/lib/ideas";
import { isDue, pledgeFact, type Pledge } from "@/lib/pledges";
import { resolvePledge } from "@/lib/pledges.server";
import { supabaseConfigured, supabaseServer } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Edit idea | Deployership", robots: { index: false } };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const ERRORS: Record<string, string> = {
  repo: "The repo must look like owner/name, or be a github.com link.",
  url: "The live URL must be a full web address.",
  save: "The changes could not be saved. Try again.",
  due: "Pick a deadline after today and within two years.",
  evidence: "Add a repo or a live URL, so the deadline has something to check.",
};

type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ saved?: string; error?: string; pledged?: string }> };

export default async function IdeaEditor({ params, searchParams }: Props) {
  const { id } = await params;
  const { saved, error, pledged } = await searchParams;
  if (!UUID.test(id)) notFound();
  if (!supabaseConfigured()) redirect("/auth/sign-in");
  const db = await supabaseServer();
  const { data: auth } = await db.auth.getUser();
  if (!auth.user) redirect(`/auth/sign-in?next=/ideas/${id}`);

  const { data } = await db.from("ideas").select("*").eq("id", id).maybeSingle();
  if (!data) notFound();
  const idea = data as IdeaRow;
  const [{ data: votes }, { data: pledgeRow }] = await Promise.all([
    db.from("votes").select("problem, workaround, will_test, beta_email, created_at").eq("idea_id", id).order("created_at"),
    db.from("pledges").select("*").eq("idea_id", id).maybeSingle(),
  ]);
  const answers = votes ?? [];
  const now = new Date();
  const p: Pledge | null = pledgeRow ? await resolvePledge(id, pledgeRow as Pledge, now) : null;
  const preview = ownerPreview(idea, answers.length, p);
  const card = ideaCard(preview, now);
  const tomorrow = new Date(now.getTime() + 86_400_000).toISOString().slice(0, 10);
  const prompts = [
    { name: "Build brief", text: buildBrief(idea, answers) },
    { name: "Starter prompt for Claude Code", text: starterPrompt(idea, "claude-code", answers) },
    { name: "Starter prompt for Lovable", text: starterPrompt(idea, "lovable", answers) },
  ];
  const message = error ? ERRORS[error] : saved ? "Saved." : pledged ? "Pledged. The date is now fixed." : null;

  return (
    <main className="mx-auto max-w-[1180px] px-4 pb-24 sm:px-8">
      <SiteHeader>
        <Link href="/ideas" className={link}>
          Your ideas
        </Link>
      </SiteHeader>

      <div className="grid gap-14 pt-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,500px)] lg:gap-16 lg:pt-14">
        {/* The public card, as a stranger will see it, and the controls that decide what they see. */}
        <aside className="lg:order-2">
          <div className="lg:sticky lg:top-8">
            <Card data={card} tier="unminted" />
            <div className="mt-8 rounded-2xl border border-line p-5 text-[14px] leading-relaxed">
              <p className="text-[15px] text-ink">{idea.published ? "Published" : "Private. Only you can see it."}</p>
              {idea.published && (
                <p className="mt-1 text-ink-2">
                  Anyone with the link can see{" "}
                  <Link href={`/i/${id}`} className={link}>
                    the public card
                  </Link>
                  .
                </p>
              )}
              <div className="mt-4 flex flex-wrap gap-3">
                <form action={setPublished.bind(null, id, !idea.published)}>
                  <button type="submit" className={idea.published ? btn : primary}>
                    {idea.published ? "Unpublish" : "Publish"}
                  </button>
                </form>
                <form action={setHideTitle.bind(null, id, !idea.hide_title)}>
                  <button type="submit" className={btn} aria-pressed={idea.hide_title}>
                    {idea.hide_title ? "Show title" : "Hide title"}
                  </button>
                </form>
                {idea.published && <CopyButton path={`/i/${id}`} label="Copy link" />}
                {idea.published && (
                  <ShareOnX path={`/i/${id}`} text={`${preview.title ?? "An idea I haven't shipped yet"}. ${interestLine(preview.interested)}. Would you use it?`} />
                )}
              </div>
              <h2 className="mt-6 text-[15px] text-ink">What the public card shows</h2>
              <ul className="mt-2 grid list-disc gap-1 pl-5 text-ink-2">
                <li>{idea.hide_title ? "No title: it reads “Unshipped project”" : `The title, “${idea.title}”`}</li>
                {idea.one_liner && <li>The one-line description</li>}
                {idea.problem && <li>The problem</li>}
                <li>
                  Status ({BOARD_LABEL[idea.stage]}) and whether code exists{idea.repo ? ", with the repo link" : ""}
                  {idea.live_url ? " and the live link" : ""}
                </li>
                {idea.first_mentioned && <li>The month it first came up{idea.chats ? " and in how many chats" : ""}</li>}
                <li>{interestLine(preview.interested)}, as a count only</li>
                {p && <li>The pledge date and the evidence checked at the deadline</li>}
                <li>The label {PROVENANCE[idea.provenance]}</li>
              </ul>
              <p className="mt-3 text-ink-2">Never public: the chat title, your notes and next step, and anyone&apos;s answers.</p>
            </div>
          </div>
        </aside>

        <div className="min-w-0">
          <h1 className="font-display text-[36px] leading-[1.08] [overflow-wrap:anywhere] sm:text-[48px]">{idea.title}</h1>
          {idea.first_mentioned && (
            <p className="mt-3 text-[14px] text-ink-2">
              First mentioned {idea.first_mentioned}
              {idea.source_chat ? ` in “${idea.source_chat}”` : ""}
              {idea.chats ? `, ${idea.chats} ${idea.chats === 1 ? "chat" : "chats"}` : ""}. {PROVENANCE[idea.provenance]}.
            </p>
          )}
          {message && (
            <p role={error ? "alert" : "status"} className="mt-6 rounded-2xl border border-line p-4 text-[15px]">
              {message}
            </p>
          )}

          <form action={updateIdea.bind(null, id)} className="mt-10 grid gap-5">
            <label className={label}>
              Title
              <input name="title" defaultValue={idea.title} required maxLength={80} className={field} />
            </label>
            <label className={label}>
              What it is, in one line
              <input name="one_liner" defaultValue={idea.one_liner ?? ""} maxLength={140} className={field} />
            </label>
            <label className={label}>
              The problem it solves
              <textarea name="problem" defaultValue={idea.problem ?? ""} maxLength={600} rows={3} className={field} />
            </label>
            <div className="grid gap-5 sm:grid-cols-2">
              <label className={label}>
                Stage
                <select name="stage" defaultValue={idea.stage} className={field}>
                  {BOARD_STAGES.map((s) => (
                    <option key={s} value={s}>
                      {BOARD_LABEL[s]}
                    </option>
                  ))}
                </select>
              </label>
              <label className="flex items-center gap-2 self-end pb-3 text-[14px] text-ink-2">
                <input type="checkbox" name="has_code" defaultChecked={idea.has_code} /> Code exists
              </label>
            </div>
            <div className="grid gap-5 sm:grid-cols-2">
              <label className={label}>
                GitHub repo
                <input name="repo" defaultValue={idea.repo ?? ""} placeholder="owner/name" className={field} />
              </label>
              <label className={label}>
                Live URL
                <input name="live_url" type="url" defaultValue={idea.live_url ?? ""} placeholder="https://" className={field} />
              </label>
            </div>
            <label className={label}>
              Next step <span className="text-[12px]">Private</span>
              <input name="next_step" defaultValue={idea.next_step ?? ""} maxLength={280} className={field} />
            </label>
            <label className={label}>
              Notes <span className="text-[12px]">Private</span>
              <textarea name="details" defaultValue={idea.details ?? ""} maxLength={4000} rows={4} className={field} />
            </label>
            <button type="submit" className={`${primary} justify-self-start`}>
              Save
            </button>
          </form>

          <section className="mt-20 border-t border-line pt-10">
            <h2 className="font-display text-[28px]">Interest</h2>
            <p className="mt-2 text-[15px] text-ink-2">
              {interestLine(answers.length)}. Signed-in accounts, one each. It is interest, not demand. Only you see what they wrote.
            </p>
            {answers.length ? (
              <ul className="mt-6 grid gap-3">
                {answers.map((a, k) => (
                  <li key={k} className="rounded-2xl border border-line p-4 text-[14px] leading-relaxed">
                    {a.problem ? <p className="text-ink">{a.problem}</p> : <p className="text-ink-2">No problem written.</p>}
                    {a.workaround && <p className="mt-1 text-ink-2">Uses today: {a.workaround}</p>}
                    <p className="mt-2 text-[13px] text-ink-2">
                      {[a.will_test && "Would test an early version", a.created_at.slice(0, 10)].filter(Boolean).join(", ")}
                      {a.beta_email && (
                        <>
                          {", beta: "}
                          <a href={`mailto:${a.beta_email}`} className={link}>
                            {a.beta_email}
                          </a>
                        </>
                      )}
                    </p>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-4 text-[14px] text-ink-2">{idea.published ? "No one yet. Share the link." : "Publish the idea to collect interest."}</p>
            )}
          </section>

          <section id="pledge" className="mt-16 border-t border-line pt-10">
            <h2 className="font-display text-[28px]">{p ? "Pledge" : "Pledge a ship date"}</h2>
            {!p ? (
              <form action={pledge.bind(null, id)} className="mt-4 grid gap-5">
                <p className="max-w-[60ch] text-[15px] leading-relaxed text-ink-2">
                  The date can&apos;t move once you pledge. After it passes, the card says shipped if the repo published a release during the
                  pledge or the live URL answers. Commits are shown, but they don&apos;t count as shipping.
                </p>
                <label className={`${label} max-w-[240px]`}>
                  Ship by (end of day, UTC)
                  <input type="date" name="due" required min={tomorrow} className={field} />
                </label>
                <div className="grid gap-5 sm:grid-cols-2">
                  <label className={label}>
                    GitHub repo
                    <input name="repo" defaultValue={idea.repo ?? ""} placeholder="owner/name" className={field} />
                  </label>
                  <label className={label}>
                    Live URL
                    <input name="live_url" type="url" defaultValue={idea.live_url ?? ""} placeholder="https://" className={field} />
                  </label>
                </div>
                <button type="submit" className={`${btn} justify-self-start`}>
                  Pledge
                </button>
              </form>
            ) : (
              <div className="mt-4 text-[15px] leading-relaxed">
                <p className="text-ink">
                  {pledgeFact(p, now).value}. {pledgeFact(p, now).note}.
                </p>
                <p className="mt-1 text-ink-2">
                  Checked against {[p.repo && `github.com/${p.repo}`, p.live_url].filter(Boolean).join(" and ")}.
                </p>
                {p.evidence && (
                  <ul className="mt-4 grid gap-2 text-[14px]">
                    {p.evidence.map((e) => (
                      <li key={e.what} className="text-ink-2">
                        <span className="text-ink">{e.what}: {e.value}</span>.{" "}
                        <a href={e.source_url} className={`${link} break-all`}>
                          Source
                        </a>
                        , read {e.fetched_at.slice(0, 16).replace("T", " ")} UTC
                      </li>
                    ))}
                  </ul>
                )}
                {!p.outcome && !isDue(p, now) && (
                  <form action={withdrawPledge.bind(null, id)} className="mt-4">
                    <button type="submit" className="text-[14px] underline decoration-line underline-offset-4">
                      Withdraw the pledge
                    </button>
                  </form>
                )}
              </div>
            )}
          </section>

          <section className="mt-16 border-t border-line pt-10">
            <h2 className="font-display text-[28px]">Resurrect</h2>
            <p className="mt-2 max-w-[60ch] text-[15px] leading-relaxed text-ink-2">
              A build brief and a starter prompt, written from this idea&apos;s own fields. Paste one into your own AI. Nothing runs here.
            </p>
            <div className="mt-6 grid gap-3">
              {prompts.map((pr) => (
                <details key={pr.name} className="rounded-2xl border border-line p-4">
                  <summary className="cursor-pointer text-[15px]">{pr.name}</summary>
                  <pre className="mt-3 max-h-[320px] overflow-auto whitespace-pre-wrap [overflow-wrap:anywhere] font-mono text-[12.5px] leading-relaxed text-ink-2">
                    {pr.text}
                  </pre>
                  <div className="mt-3">
                    <CopyButton text={pr.text} label="Copy" />
                  </div>
                </details>
              ))}
            </div>
          </section>

          <details className="mt-16 border-t border-line pt-10 text-[14px]">
            <summary className="cursor-pointer text-ink-2">Delete this idea</summary>
            <p className="mt-3 text-ink-2">This removes the idea, its interest and its pledge. It can&apos;t be undone.</p>
            <form action={deleteIdea.bind(null, id)} className="mt-3">
              <button type="submit" className={btn}>
                Delete
              </button>
            </form>
          </details>
        </div>
      </div>
    </main>
  );
}
