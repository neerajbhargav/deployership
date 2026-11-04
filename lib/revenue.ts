// Market value, opt-in (DECISIONS.md #23, #30, #33): 12 months of revenue read from Stripe with a builder's restricted key.
// Stripe gives revenue, not profit, so the card shows a revenue scenario: revenue × a multiple the builder states.
// It is never an appraisal, never added to replacement spend or rebuild cost. Only GET requests, ever.

export type Revenue = { currency: string; gross: number; refunds: number; net: number; charges: number }; // minor units
export type RevenueRead =
  | { ok: true; revenue: Revenue[]; period_start: string; period_end: string; read_at: string; source_url: string }
  | { ok: false; reason: string };

const KEY = /^rk_live_[A-Za-z0-9]{16,}$/;

export function checkStripeKey(raw: string): { ok: true; key: string } | { ok: false; reason: string } {
  const key = raw.trim();
  if (/^sk_/.test(key)) return { ok: false, reason: "That is a secret key, which can move money. Make a restricted key with Read on Charges only." };
  if (/^rk_test_/.test(key)) return { ok: false, reason: "That is a test-mode key. Test charges are not revenue; use a live restricted key." };
  if (!KEY.test(key)) return { ok: false, reason: "Paste a Stripe restricted key. It starts with rk_live_." };
  return { ok: true, key };
}

const ymd = (d: Date) => d.toISOString().slice(0, 10);

/** The 12 complete calendar months before the current one (UTC), so a read on the 1st and the 30th cover the same span. */
export function revenuePeriod(now: Date) {
  const y = now.getUTCFullYear();
  const m = now.getUTCMonth();
  return { start: ymd(new Date(Date.UTC(y - 1, m, 1))), end: ymd(new Date(Date.UTC(y, m, 1))) };
}

const API = "https://api.stripe.com/v1/charges";
type Charge = { id: string; amount: number; amount_refunded: number; currency: string; status: string; captured?: boolean };

/** Gross succeeded charges minus refunds, per currency. A read that can't finish stores nothing. */
export async function readRevenue(key: string, now: Date, f: typeof fetch = fetch, maxPages = 500): Promise<RevenueRead> {
  const { start, end } = revenuePeriod(now);
  const q = new URLSearchParams({ limit: "100", "created[gte]": String(Date.parse(start) / 1000), "created[lt]": String(Date.parse(end) / 1000) });
  const totals = new Map<string, Revenue>();
  let after = "";
  for (let page = 0; ; page++) {
    if (page === maxPages) return { ok: false, reason: `More than ${(maxPages * 100).toLocaleString("en-US")} charges in 12 months, so the read stopped. Nothing was stored.` };
    let res: Response;
    try {
      res = await f(`${API}?${q}${after ? `&starting_after=${encodeURIComponent(after)}` : ""}`, {
        method: "GET",
        headers: { authorization: `Bearer ${key}` },
        signal: AbortSignal.timeout(15_000),
      });
    } catch {
      return { ok: false, reason: "Stripe didn't answer. Try again in a minute." };
    }
    if (res.status === 401) return { ok: false, reason: "Stripe didn't accept that key. Check it, or make a new one." };
    if (res.status === 403) return { ok: false, reason: "The key can't read charges. Give it Read on Charges, and nothing else." };
    if (!res.ok) return { ok: false, reason: "Stripe didn't answer. Try again in a minute." };
    const body = (await res.json()) as { data?: Charge[]; has_more?: boolean };
    const data = Array.isArray(body.data) ? body.data : [];
    for (const c of data) {
      // An authorization that was never captured took no money.
      if (c.status !== "succeeded" || c.captured === false || !Number.isInteger(c.amount)) continue;
      const t = totals.get(c.currency) ?? { currency: c.currency, gross: 0, refunds: 0, net: 0, charges: 0 };
      t.gross += c.amount;
      t.refunds += Number.isInteger(c.amount_refunded) ? c.amount_refunded : 0;
      t.net = t.gross - t.refunds;
      t.charges += 1;
      totals.set(c.currency, t);
    }
    if (!body.has_more || !data.length) break;
    after = data.at(-1)!.id;
  }
  const revenue = [...totals.values()].sort((a, b) => a.currency.localeCompare(b.currency));
  return { ok: true, revenue, period_start: start, period_end: end, read_at: now.toISOString(), source_url: API };
}

// Stripe's zero-decimal currencies (docs.stripe.com/currencies): amounts are whole units, with no cents.
const ZERO = new Set(["bif", "clp", "djf", "gnf", "jpy", "kmf", "krw", "mga", "pyg", "rwf", "ugx", "vnd", "vuv", "xaf", "xof", "xpf"]);

/** "$118" or "$118.50": cents only when there are any. */
export function money(minor: number, currency: string) {
  const units = ZERO.has(currency) ? minor : minor / 100;
  const cents = !ZERO.has(currency) && minor % 100 !== 0;
  return new Intl.NumberFormat("en-US", { style: "currency", currency: currency.toUpperCase(), minimumFractionDigits: cents ? 2 : 0, maximumFractionDigits: cents ? 2 : 0 }).format(units);
}

/** Revenue × the builder's stated multiple, per currency. No multiple, no scenario. */
export const scenario = (revenue: Revenue[], multiple: number | null) =>
  multiple ? revenue.map((r) => ({ currency: r.currency, net: money(r.net, r.currency), value: money(Math.round(r.net * multiple), r.currency) })) : [];
