import type { Metadata } from "next";
import Link from "next/link";
import { catalog, finderItems } from "../catalog";
import CardFinder from "../CardFinder";
import { SITE_IMAGE } from "../site";

const description = "What Deployership stores and where. Pastes stay in your browser, ideas are private until you publish one, and share links carry only what they list.";
export const metadata: Metadata = { title: "Privacy | Deployership", description, openGraph: { title: "Privacy", description, images: [SITE_IMAGE] } };

const { cards } = catalog();

export default function Privacy() {
  return (
    <main className="prose-page mx-auto max-w-[760px] px-4 pb-24 sm:px-8">
      <section className="pt-8 sm:pt-14">
        <h1 className="font-display text-[40px] leading-[1.05] sm:text-[56px]">Privacy</h1>
        <p className="!mt-4 !text-[16px]">
          What Deployership stores, where it is kept, and who can see it. In short: what you paste stays in your browser, your ideas are private until you publish one, and a
          share link carries only what the page lists before you share it.
        </p>
      </section>

      <h2 id="browser">What stays in your browser</h2>
      <ul>
        <li>
          <strong>Your AI&apos;s reply or chat export</strong> on the Unshipped page is read in your browser. The reply, your chat titles and your chat history are never
          uploaded.
        </li>
        <li>
          <strong>A Mac scan</strong> you paste on the Your Mac page is matched in your browser and never uploaded. So is a list of apps you pick.
        </li>
        <li>
          <strong>
            <code>npx deployership</code>
          </strong>{" "}
          reads your Claude Code, Codex and Cursor history on your own computer, and groups it with your own <code>claude</code> or <code>codex</code> command, under your
          own account with that provider. It sends nothing to Deployership. You paste its result yourself.
        </li>
      </ul>

      <h2 id="links">Share links</h2>
      <p>
        A shared Unshipped or Your Mac card is a link that carries its card in the address itself: the counts, and only the names you chose to show. Before you share, the
        page lists exactly what the link makes public.
      </p>
      <p>
        <strong>Share links are encoded, not encrypted.</strong> Anyone with the link can read everything it carries. Deployership does not save share links, but like any web
        address, a link can appear in the request logs of our host, Vercel, and on any site where it is posted.
      </p>

      <h2 id="accounts">Accounts and ideas</h2>
      <ul>
        <li>Sign-in uses GitHub or a one-time email link, through Supabase Auth. We keep only what sign-in needs to know it is you.</li>
        <li>
          <strong>Ideas are private by default.</strong> A saved idea is visible only to you until you publish it, and hiding its title is one tap. Saved ideas live in our
          Supabase database, where row-level security limits each idea to its owner.
        </li>
        <li>A vote that you would use someone&apos;s idea is tied to your account, so it counts once.</li>
      </ul>

      <h2 id="public-data">Cards about public apps</h2>
      <p>
        A Deployership card about an app shows only public data: Homebrew analytics, the GitHub API, the Mac App Store and Sparkle update feeds, each with its source and the
        date it was read. Nothing about a builder is collected beyond what those sources publish. How each number is computed is on the <Link href="/methods">methods</Link>{" "}
        page.
      </p>

      <h2 id="analytics">Analytics</h2>
      <p>
        Deployership counts page views with Vercel Web Analytics, which sets no cookies. There are no tracking pixels, no ads, and no third-party trackers. Nothing is for
        sale, so there is no payment data to keep.
      </p>

      <h2 id="claim">Claim or remove a card</h2>
      <p>
        Every card about an app you did not make has a link on its page to claim it or ask for it to be removed. It opens a request on GitHub. Removal requests are honored.
        Find the card here:
      </p>
      <div className="mt-5 max-w-[480px]">
        <CardFinder items={finderItems(cards)} />
      </div>
    </main>
  );
}
