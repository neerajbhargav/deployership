import type { Metadata } from "next";
import SiteHeader from "@/app/auth/SiteHeader";
import { field, label, primary, btn } from "@/app/ideas/ui";
import { supabaseConfigured } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Sign in | Deployership", robots: { index: false } };

const ERRORS: Record<string, string> = {
  email: "Enter a full email address.",
  rate: "Too many links in a short time. Wait a minute, then ask again.",
  send: "The link could not be sent. Try again.",
  link: "That link has expired or was already used. Ask for a new one.",
  github: "GitHub sign-in did not finish. Try again.",
};

type Props = { searchParams: Promise<{ next?: string; sent?: string; error?: string }> };

export default async function SignIn({ searchParams }: Props) {
  const { next = "/ideas", sent, error } = await searchParams;
  return (
    <main className="mx-auto max-w-[1180px] px-4 pb-24 sm:px-8">
      <SiteHeader />
      <section className="mx-auto max-w-[420px] pt-12 sm:pt-24">
        {!supabaseConfigured() ? (
          <>
            <h1 className="font-display text-[40px] leading-[1.05] sm:text-[48px]">Sign in</h1>
            <p className="mt-4 text-[16px] leading-relaxed text-ink-2">
              Accounts are not open yet. The collection, Your Mac and every card work without one.
            </p>
            <a href="/collection" className="mt-8 inline-block text-[14px] underline decoration-line underline-offset-4">
              Browse the collection
            </a>
          </>
        ) : sent ? (
          <>
            <h1 className="font-display text-[40px] leading-[1.05] sm:text-[48px]">Check your email</h1>
            <p className="mt-4 text-[16px] leading-relaxed text-ink-2">
              The sign-in link is on its way. It works once, for an hour, in any browser.
            </p>
            <a href={`/auth/sign-in?next=${encodeURIComponent(next)}`} className="mt-8 inline-block text-[14px] underline decoration-line underline-offset-4">
              Use another email
            </a>
          </>
        ) : (
          <>
            <h1 className="font-display text-[40px] leading-[1.05] sm:text-[48px]">Sign in</h1>
            <p className="mt-4 text-[16px] leading-relaxed text-ink-2">Your ideas stay private until you publish one.</p>

            {error && ERRORS[error] && (
              <p role="alert" className="mt-6 rounded-2xl border border-line p-4 text-[15px] leading-relaxed">
                {ERRORS[error]}
              </p>
            )}

            <form action="/auth/email" method="post" className="mt-10 grid gap-4">
              <input type="hidden" name="next" value={next} />
              <label className={label}>
                Email
                <input type="email" name="email" required autoComplete="email" inputMode="email" className={field} />
              </label>
              <button type="submit" className={`${primary} justify-self-start`}>
                Email me a sign-in link
              </button>
            </form>

            <div className="my-10 flex items-center gap-4 text-[13px] text-ink-2" aria-hidden>
              <span className="h-px flex-1 bg-line" />
              or
              <span className="h-px flex-1 bg-line" />
            </div>

            <form action="/auth/github" method="post">
              <input type="hidden" name="next" value={next} />
              <button type="submit" className={btn}>
                Continue with GitHub
              </button>
            </form>
            <p className="mt-3 text-[13px] leading-relaxed text-ink-2">Claiming a shipped card needs GitHub. Everything else works with email.</p>
          </>
        )}
      </section>
    </main>
  );
}
