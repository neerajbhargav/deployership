import type { Metadata } from "next";
import Link from "next/link";
import indexJson from "@/data/cask-index.json";
import pricesJson from "@/data/prices.json";
import { TIER_NAME } from "@/lib/evidence";
import type { CaskIndex } from "@/lib/match";

import { catalog } from "../catalog";
import { SITE_IMAGE } from "../site";
import { FINISHES } from "./finishes";

const description = "How every finish and every figure on a Deployership card is computed, what each one verifies, and what is self-reported.";
export const metadata: Metadata = { title: "Methods | Deployership", description, openGraph: { title: "Methods", description, images: [SITE_IMAGE] } };

// Computed at build time, so the page says what the data says today.
const { cards, counts } = catalog();
const index = indexJson as unknown as CaskIndex;
const priced = Object.keys(pricesJson).length;
const withDollar = cards.filter((c) => c.data.figure.currency).length;
const n = (x: number) => x.toLocaleString("en-US");
const unverified = cards.filter((c) => !c.tier).length;

const KINDS = [
  {
    card: "Deployership card",
    status: "Verified",
    text: "Every number is read from a public source: Homebrew analytics, the GitHub API, the Mac App Store and Sparkle update feeds. A builder's own shipped.json is shown as what the builder says, and never changes a finish.",
  },
  {
    card: "Unshipped card",
    status: "Self-reported",
    text: "The counts come from your own AI's answer or your own export, read in your browser. The card says so in its corner, sits on matte, unminted stock, and never gets a finish.",
  },
  {
    card: "Your Mac card",
    status: "Self-reported list, public facts",
    text: "The app list is yours: a pasted scan or apps you picked. The facts about each app (Homebrew, license, builder) are public. The card says which, and never gets a finish.",
  },
];

export default function Methods() {
  return (
    <main className="prose-page mx-auto max-w-[760px] px-4 pb-24 sm:px-8">
      <section className="pt-8 sm:pt-14">
        <h1 className="font-display text-[40px] leading-[1.05] sm:text-[56px]">Methods</h1>
        <p className="!mt-4 !text-[16px]">
          How every finish and every figure on a card is computed, what each one verifies, and what it does not. Every number on a card links to the source it was read
          from, with the date it was read. If a number has no source, the card shows nothing.
        </p>
      </section>

      <h2 id="verified">Verified or self-reported</h2>
      <dl className="mt-5 grid gap-px overflow-hidden rounded-2xl border border-line bg-line">
        {KINDS.map((k) => (
          <div key={k.card} className="bg-page p-5">
            <dt className="flex flex-wrap items-baseline justify-between gap-x-4">
              <span className="font-display text-[21px]">{k.card}</span>
              <span className="text-[14px] text-ink">{k.status}</span>
            </dt>
            <dd className="mt-1.5 text-[15px] leading-relaxed text-ink-2">{k.text}</dd>
          </div>
        ))}
      </dl>

      <h2 id="finishes">Finishes</h2>
      <p>
        A finish is computed from evidence, never chosen and never bought. Each finish needs the one before it. Across the {n(cards.length)} cards on file today:{" "}
        {[...FINISHES.map((f) => `${f.name} ${n(counts[f.tier])}`), ...(unverified ? [`not verified ${n(unverified)}`] : [])].join(", ")}.
      </p>
      <ol className="mt-6">
        {FINISHES.map((f) => (
          <li key={f.tier} className="!max-w-none border-t border-line py-5 !text-ink first:border-t-0">
            <h3 className="!mt-0 flex items-center gap-3">
              <span className="lp-chip lp-metal" data-tier={f.tier} aria-hidden />
              {f.name}
            </h3>
            <p>
              <strong>Rule.</strong> {f.rule}
            </p>
            <p className="!mt-1">
              <strong>Verifies.</strong> {f.verifies}
            </p>
          </li>
        ))}
      </ol>

      <h3>How the rules read the evidence</h3>
      <ul>
        <li>
          <strong>The homepage answers</strong> when it returns a status below 400, or 401, 403 or 429 (bot protection answering means the site is up). A 404, 410, a 5xx or
          no answer is not live. An archived repo or a deprecated Homebrew cask is not live either.
        </li>
        <li>
          <strong>A release</strong> is a stable release on GitHub, the Mac App Store or a Sparkle feed. Prereleases (weekly builds, release candidates) are left out, except
          for channel casks such as <code>thaw@beta</code>, which install prereleases by design.
        </li>
        <li>
          <strong>Homebrew installs</strong> are install events in the last 365 days, not people. Homebrew analytics are opt-out, so they undercount.
        </li>
        <li>
          <strong>Release downloads</strong> count app files only: installers, plus the file type the cask installs. They can include auto-updates and are not unique users.
        </li>
        <li>
          <strong>The first release</strong> is the oldest one read. When an app has more releases than were read, it is a lower bound, and the release count reads
          &ldquo;100+&rdquo;.
        </li>
        <li>
          <strong>Open source</strong> for {TIER_NAME.secret} means an OSI-approved license, such as MIT, Apache-2.0, GPL, BSD or MPL, on the public repo. Staff picks are
          not in use yet.
        </li>
      </ul>

      <h2 id="figures">Dollar figures</h2>
      <p>
        Each figure has its own label and its own method. They are never added together or shown as one value, and none of them is an appraisal. Ideas get no dollar
        figure. {withDollar ? `${n(withDollar)} cards show one today.` : "No card shows one yet."}
      </p>

      <h3>Estimated replacement spend</h3>
      <p>
        <strong>Who gets it.</strong> Free or open-source apps with Homebrew install data and a listed paid alternative. It leads the card when it exists.
      </p>
      <p>
        <strong>Method.</strong> Homebrew installs in the last 365 days, times the year-one cost of the cheapest paid alternative listed on AlternativeTo or OpenAlternative.
        Year-one cost is the annual plan, or the monthly price times 12, or a one-time license, at the lowest paid tier.
      </p>
      <p>
        <strong>Assumptions.</strong> Install events are not unique users or continued use, and the people who installed the app might never have bought the alternative.
        The figure is an estimate and says so.
      </p>
      <p>
        <strong>Receipt.</strong> The Homebrew analytics URL, the AlternativeTo or OpenAlternative page, the price page, and the dates each was read. Prices on file today:{" "}
        {n(priced)}.
      </p>

      <h3>Rebuild cost, estimate</h3>
      <p>
        <strong>Who gets it.</strong> Any project with public code, when there is no replacement spend.
      </p>
      <p>
        <strong>Method.</strong> <code>scc</code> with COCOMO organic defaults, leaving out vendored code, generated code and lockfiles. It runs in a public GitHub Actions
        job.
      </p>
      <p>
        <strong>Assumptions.</strong> COCOMO is a decades-old model of what code costs to write by hand. It is shown as one number labeled &ldquo;estimate&rdquo;, with no
        range, until the method is checked against projects with a known cost.
      </p>
      <p>
        <strong>Receipt.</strong> The Actions run URL and the commit SHA it measured.
      </p>

      <h3>Market valuation scenario</h3>
      <p>
        <strong>Who gets it.</strong> Builders who claim their card and opt in, after launch.
      </p>
      <p>
        <strong>Method.</strong> Verified trailing 12-month revenue, read with a read-only Stripe key, plus expenses the builder enters, each with its source. Without
        expenses, the card shows a revenue-based scenario labeled as one.
      </p>
      <p>
        <strong>Assumptions.</strong> Stripe gives revenue, not profit. The multiple is an assumption and shown as one. It is a scenario, never an appraisal.
      </p>

      <h3>Wanted spend</h3>
      <p>
        <strong>Method.</strong> The number of opted-in scanned Macs running a paid app, times its year-one cost. It estimates what people spend on that app. It does not
        measure demand for an alternative, and it never says one should be built.
      </p>

      <h2 id="receipts">Receipts</h2>
      <p>
        The back of every card lists each number on the front with its source URL, the exact field, and when it was read. On a card&apos;s page, each source is a link to the
        exact API or page, and the original read time is kept. Each card page also has a plain-text version for AI agents.
      </p>

      <h2 id="mac">Your Mac card</h2>
      <ul>
        <li>Matching runs in your browser. A pasted scan is never uploaded.</li>
        <li>Each app is matched to a Homebrew cask by its installed name, then by its bundle name. App Store apps with no cask are counted, with no other facts.</li>
        <li>
          <strong>Checked</strong> means the app&apos;s Homebrew cask links a GitHub repo by its download URL or homepage, so its license could be read.{" "}
          {n(Object.keys(index.github).length)} casks do. Apps with no linked repo are not counted as open source or as closed. The card says how many were checked.
        </li>
        <li>
          <strong>Open source</strong> on this card means that repo has a license GitHub can identify.
        </li>
        <li>
          <strong>An indie builder</strong> is a person, or an organization with under 5,000 GitHub followers.
        </li>
        <li>The replacement spend line counts only the apps you choose to show that have a price on file.</li>
      </ul>

      <h2 id="unshipped">Unshipped card</h2>
      <ul>
        <li>An Unshipped card is one project you are working on that has not shipped yet. It is self-reported: the builder&apos;s own assistant reads their chats, and the builder checks the result.</li>
        <li>Every project needs a real date, on or after ChatGPT&apos;s public launch and not in the future, and the title of the chat it came from. Projects without both are dropped.</li>
        <li>Days in progress count from the first chat where the project came up.</li>
        <li>&ldquo;Code&rdquo; shows only what the import marked as having code. A stage alone never counts.</li>
        <li>Projects that are already live are turned away: they get a Deployership card, built from public evidence, instead.</li>
      </ul>
      <p className="!mt-10">
        Something here looks wrong? <Link href="/privacy#claim">Claim or remove a card</Link>, or read <Link href="/privacy">what is stored</Link>.
      </p>
    </main>
  );
}
