// The Wanted board (docs/WANTED-RULES.md): paid apps seen on opted-in scanned Macs × their price.
// Pure: the opt-in control runs it in the browser, the API and the pages on the server.
import type { CardData } from "@/components/Card";
import type { Price, Prices } from "./mac.ts"; // relative, so node --test can load it
import type { CaskIndex } from "./match.ts";

/** Wanted prices live in data/prices.json under "wanted:<cask token>", apart from the Your Mac replacement prices. */
export const PREFIX = "wanted:";

/** cask token -> its own price, with a receipt. Only entries with a real positive price. */
export function wantedPrices(prices: Prices): Map<string, Price> {
  const out = new Map<string, Price>();
  for (const [k, p] of Object.entries(prices))
    if (k.startsWith(PREFIX) && Number.isFinite(p.year_one_usd) && p.year_one_usd > 0 && p.price_url && p.fetched_at) out.set(k.slice(PREFIX.length), p);
  return out;
}

/** The paid apps in a scan that the board counts: on the price list, each once. Nothing else leaves the browser. */
export const paidTokens = (tokens: string[], wp: Map<string, Price>) => [...new Set(tokens)].filter((t) => wp.has(t));

export const MAX_TOKENS = 20;

/** The server's check on a contribution: a pasted scan's paid-app list, nothing more. Sorted, so a list saves the same each time. */
export function checkContribution(body: unknown, wp: Map<string, Price>): { ok: true; tokens: string[] } | { ok: false; reason: string } {
  const b = body && typeof body === "object" ? (body as Record<string, unknown>) : {};
  if (b.source !== "scan") return { ok: false, reason: "Only a pasted scan counts toward the Wanted board." };
  const t = b.tokens;
  if (!Array.isArray(t) || !t.length || t.length > MAX_TOKENS || !t.every((x) => typeof x === "string"))
    return { ok: false, reason: `Send 1 to ${MAX_TOKENS} app tokens.` };
  if (new Set(t).size !== t.length) return { ok: false, reason: "Each app counts once." };
  if (!t.every((x) => wp.has(x))) return { ok: false, reason: "Only paid apps with a price on file count." };
  return { ok: true, tokens: [...t].sort() };
}

/** docs/WANTED-RULES.md rule 4: no card below 10 Macs, and public counts move in batches of 10. The SQL uses the same number. */
export const MIN_MACS = 10;

/** What public.wanted_board() returns: the released total of opted-in Macs, and each app at or above the minimum. */
export type Board = { macs: number; apps: { token: string; macs: number }[] };
export type Wanted = { token: string; name: string; macs: number; of: number; price: Price; spendCents: number };

const cents = (usd: number) => Math.round(usd * 100);

export function wantedCards(board: Board, wp: Map<string, Price>, index: CaskIndex): Wanted[] {
  const names = new Map(index.casks.map((c) => [c.token, c.name]));
  return board.apps
    .filter((a) => a.macs >= MIN_MACS && a.macs <= board.macs && wp.has(a.token) && names.has(a.token))
    .map((a) => {
      const price = wp.get(a.token)!;
      return { token: a.token, name: names.get(a.token)!, macs: a.macs, of: board.macs, price, spendCents: a.macs * cents(price.year_one_usd) };
    })
    .sort((x, y) => y.spendCents - x.spendCents || x.name.localeCompare(y.name));
}

const n = (x: number) => x.toLocaleString("en-US");
export const dollars = (c: number, exact = false) =>
  `$${(exact ? c / 100 : Math.round(c / 100)).toLocaleString("en-US", exact ? { minimumFractionDigits: c % 100 ? 2 : 0, maximumFractionDigits: 2 } : {})}`;

/** The Wanted card: matte stock (a Validated-stage card), observed counts, and the price with its receipt. */
export function wantedCard(w: Wanted, readOn: string): CardData {
  const price = cents(w.price.year_one_usd);
  const math = `${n(w.macs)} × ${dollars(price, true)} = ${dollars(w.spendCents, true)}`;
  return {
    slug: w.token, // seeds the stock and prints in the corner; the seal says it is a Wanted card
    name: w.name,
    line: `Seen on ${n(w.macs)} of ${n(w.of)} scanned Macs`,
    provenance: "Observed in scans",
    seal: "Wanted · Observed in scans",
    figure: { amount: dollars(w.spendCents), currency: true, label: "Estimated spend, year one", note: `${n(w.macs)} Macs × ${w.price.alternative}` },
    stats: [
      { value: n(w.macs), label: "Macs" },
      { value: n(w.of), label: "Opted-in Macs" },
      { value: dollars(price, true), label: "Price, year one" },
    ],
    fetched: readOn,
    method: `Opted-in scanned Macs whose latest scan includes ${w.name}, times its list price for one year on the cheapest plan: ${math}. A running app is not a purchase: trials, work licenses, family plans, discounts and tax are not seen, and opted-in Macs are not a sample of all Macs. It estimates spend on this app, nothing more.`,
    receipts: [
      {
        what: "Macs",
        value: `${n(w.macs)} of ${n(w.of)}`,
        source: "Deployership opted-in scans",
        field: `accounts whose latest pasted scan includes the ${w.token} cask; counts move in batches of ${MIN_MACS}`,
        fetched: readOn,
      },
      {
        what: `Price: ${w.price.alternative}`,
        value: dollars(price, true),
        source: w.price.price_url.replace(/^https?:\/\//, ""),
        url: w.price.price_url,
        field: w.price.basis,
        fetched: w.price.fetched_at.slice(0, 10),
      },
    ],
  };
}

/** "Nov 1, 2026", in UTC, so a read date never shifts with the viewer's clock. */
export const readOn = (iso: string) => new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });
