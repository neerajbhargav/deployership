// Market value scenario, opt-in, on the claimant's own claim page (DECISIONS.md #23, #30, #33).
// Revenue read with a Stripe restricted key; the scenario is revenue × the builder's own multiple. Never an appraisal.
import { cookies } from "next/headers";
import { addStripeKey, deleteMarket, readAgain, saveScenario } from "@/app/auth/claim/[slug]/wanted-actions";
import { btn, field, label, link, primary } from "@/app/ideas/ui";
import { money, scenario, type Revenue } from "@/lib/revenue";
import { marketValueAvailable } from "@/lib/revenue.server";
import { supabaseServer } from "@/lib/supabase/server";
import { readOn } from "@/lib/wanted";

// Context only, never applied: a cited range, read 2026-11-01 (published 2026-09-28, updated 2026-10-09).
const ACQUIRE = "https://blog.acquire.com/business-valuation-multiples-by-industry/";

type Row = { revenue: Revenue[]; period_start: string; period_end: string; read_at: string; multiple: number | null; shown: boolean };
const dayBefore = (ymd: string) => new Date(Date.parse(ymd) - 86_400_000).toISOString().slice(0, 10);

export default async function MarketValue({ slug }: { slug: string }) {
  const said = (await cookies()).get("claim_market")?.value;
  // RLS returns only your own row, and the key column is not readable at all.
  const { data } = await (await supabaseServer()).from("market_values").select("revenue, period_start, period_end, read_at, multiple, shown").eq("slug", slug).maybeSingle();
  const row = data as Row | null;
  const multiple = row?.multiple === null || row?.multiple === undefined ? null : Number(row.multiple);

  return (
    <section className="mt-8 rounded-2xl border border-line p-5 text-[14px] leading-relaxed">
      <h2 className="font-display text-[22px] leading-snug text-ink">Market value scenario</h2>
      <p className="mt-1 text-ink-2">Optional. Revenue read from Stripe, and a scenario built only on a multiple you state.</p>
      {said && (
        <p role="status" className="mt-3 text-ink">
          {said}
        </p>
      )}

      {!row ? (
        marketValueAvailable() ? (
          <form action={addStripeKey.bind(null, slug)} className="mt-4 grid gap-3">
            <label className={label}>
              Stripe restricted key
              <input name="key" type="password" required autoComplete="off" spellCheck={false} placeholder="rk_live_" className={`${field} font-mono`} />
            </label>
            <ul className="grid list-disc gap-1 pl-5 text-ink-2">
              <li>In Stripe, make a restricted key with Read on Charges and nothing else. Secret keys are refused: they can move money.</li>
              <li>The key is encrypted (AES-256-GCM) before it is stored. Only the server opens it, to read charges. No page, yours included, can read it back.</li>
              <li>Delete removes the key and every number at once.</li>
            </ul>
            <button type="submit" className={`${primary} justify-self-start`}>
              Read 12 months of revenue
            </button>
          </form>
        ) : (
          <p className="mt-3 text-ink-2">Not available on this server yet: it has no encryption secret set.</p>
        )
      ) : (
        <>
          <div className="mt-4 grid gap-1">
            <p className="text-ink-2">Revenue, last 12 complete months</p>
            {row.revenue.length ? (
              row.revenue.map((r) => (
                <p key={r.currency}>
                  <span className="font-display text-[32px] leading-none text-ink [font-variant-numeric:lining-nums_tabular-nums]">{money(r.net, r.currency)}</span>
                  <span className="mt-1 block text-ink-2">
                    {money(r.gross, r.currency)} in succeeded charges minus {money(r.refunds, r.currency)} refunded, from {r.charges.toLocaleString("en-US")} charges.
                  </span>
                </p>
              ))
            ) : (
              <p className="font-display text-[32px] leading-none text-ink">$0</p>
            )}
            <p className="text-ink-2">
              {readOn(row.period_start)} to {readOn(dayBefore(row.period_end))}, read with your read-only key on {readOn(row.read_at)}. Not profit: Stripe has no expenses.
            </p>
          </div>

          <form action={saveScenario.bind(null, slug)} className="mt-5 grid gap-3 border-t border-line pt-4">
            <label className={label}>
              Your multiple of revenue <span className="text-[12px]">Your own assumption. Leave it empty for no scenario.</span>
              <input name="multiple" type="number" inputMode="decimal" step="0.1" min="0.1" max="50" defaultValue={multiple ?? ""} className={`${field} max-w-[10rem]`} />
            </label>
            <p className="text-[13px] text-ink-2">
              For context only, never applied: Acquire.com gives 1x to 3x revenue as a typical SaaS range, which it calls directional, with no sample (
              <a href={ACQUIRE} className={link}>
                Sep 28, 2026
              </a>
              , read Nov 1, 2026).
            </p>
            <label className="flex items-center gap-2 text-ink-2">
              <input type="checkbox" name="shown" defaultChecked={row.shown} className="size-4 accent-current" /> Show the scenario on my card
            </label>
            <button type="submit" className={`${btn} justify-self-start`}>
              Save
            </button>
          </form>

          {scenario(row.revenue, multiple).map((s) => (
            <p key={s.currency} className="mt-4 text-ink">
              Revenue scenario: {s.net} × {multiple} = <span className="font-display text-[22px] [font-variant-numeric:lining-nums_tabular-nums]">{s.value}</span>
              <span className="block text-ink-2">
                At your stated {multiple}× revenue. A scenario, not an appraisal and not profit. It is never added to replacement spend or rebuild cost.
              </span>
            </p>
          ))}

          <div className="mt-5 flex flex-wrap gap-3 border-t border-line pt-4">
            <form action={readAgain.bind(null, slug)}>
              <button type="submit" className={btn}>
                Read again
              </button>
            </form>
            <form action={deleteMarket.bind(null, slug)}>
              <button type="submit" className={btn}>
                Delete the key and every number
              </button>
            </form>
          </div>
        </>
      )}
    </section>
  );
}
