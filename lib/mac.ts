// Your Mac card: counts from the matched apps, the share link, the thank-them list and the card itself.
// Pure: the maker page runs it in the browser, the share page and image run it on the server.
import type { CardData, Receipt } from "@/components/Card";
import type { CaskIndex, GitHubInfo, Matched, Source, Sponsor } from "./match.ts"; // relative, so node --test can load it

export const MODES = ["scan", "pick"] as const;
export type Mode = (typeof MODES)[number];

export type MacSummary = {
  mode: Mode; // a pasted scan (observed) or apps picked by hand; never mixed
  apps: number;
  homebrew: number; // apps matched to a Homebrew cask
  checked: number; // apps whose cask links a GitHub repo, so their license could be read
  openSource: number; // of the checked apps, those whose GitHub repo has a license
  indie: number; // distinct small builders behind the apps
  shown: string[]; // cask tokens the owner chose to show; the only app names a share link carries
};

// A price for the "replacement spend" line: the cheapest paid alternative to a free app, with its receipt (data/prices.json).
export type Price = {
  year_one_usd: number;
  alternative: string;
  alternative_url: string;
  price_url: string;
  basis: string;
  fetched_at: string;
  /** Where the alternative is listed as a paid alternative to this app (AlternativeTo), and when that page was read. */
  listing_url?: string;
  listing_read_at?: string;
};
export type Prices = Record<string, Price>;

export const MAX_SHOWN = 30;

const gh = (index: CaskIndex, token: string): GitHubInfo | null => (Object.hasOwn(index.github, token) ? index.github[token] : null);
const makersOf = (infos: (GitHubInfo | null)[]) => new Set(infos.filter((g) => g?.small_builder).map((g) => g!.maker.login));

export function summarizeMac(matched: Matched[], mode: Mode, shown: string[]): MacSummary {
  return {
    mode,
    apps: matched.length,
    homebrew: matched.filter((m) => m.cask).length,
    checked: matched.filter((m) => m.github).length,
    openSource: matched.filter((m) => m.github?.open_source).length,
    indie: makersOf(matched.map((m) => m.github)).size,
    shown,
  };
}

const PLATFORMS: Record<string, string> = {
  GITHUB: "GitHub Sponsors",
  PATREON: "Patreon",
  KO_FI: "Ko-fi",
  OPEN_COLLECTIVE: "Open Collective",
  BUY_ME_A_COFFEE: "Buy Me a Coffee",
  LIBERAPAY: "Liberapay",
  POLAR: "Polar",
  THANKS_DEV: "thanks.dev",
};
/** "Ko-fi", or the site's own name for a custom link ("paypal.me"). */
export const sponsorLabel = (s: Sponsor) =>
  Object.hasOwn(PLATFORMS, s.platform) ? PLATFORMS[s.platform] : new URL(s.url).hostname.replace(/^www\./, "");

export type Builder = { login: string; name: string; repo: string; apps: { token: string; name: string }[]; sponsors: Sponsor[]; source: Source | null };

/** The small builders behind these casks, each with their own sponsor links (straight to them, never through us). */
export function thankList(tokens: string[], index: CaskIndex): Builder[] {
  const byLogin = new Map<string, Builder>();
  for (const token of tokens) {
    const g = gh(index, token);
    const cask = index.casks.find((c) => c.token === token);
    if (!g?.small_builder || !cask) continue;
    const b = byLogin.get(g.maker.login) ?? { login: g.maker.login, name: g.maker.name ?? g.maker.login, repo: g.repo, apps: [], sponsors: [], source: null };
    b.apps.push({ token, name: cask.name });
    for (const s of g.sponsors ?? []) if (/^https?:\/\//.test(s.url) && !b.sponsors.some((x) => x.url === s.url)) b.sponsors.push(s);
    b.source ??= g.sponsors_source ?? null;
    byLogin.set(g.maker.login, b);
  }
  return [...byLogin.values()].sort((a, b) => a.name.localeCompare(b.name, "en", { sensitivity: "base" }));
}

// Share link: plain query parameters, so anyone can read exactly what it carries. The URL is untrusted, so decoding re-checks everything.
export function encodeMacShare(s: MacSummary, date: string): string {
  const q = new URLSearchParams({ m: s.mode, n: String(s.apps), h: String(s.homebrew), c: String(s.checked), o: String(s.openSource), b: String(s.indie) });
  if (s.shown.length) q.set("t", s.shown.join(","));
  q.set("d", date);
  return q.toString();
}

export function decodeMacShare(q: URLSearchParams, index: CaskIndex): { summary: MacSummary; date: string } | null {
  const whole = (name: string, max: number) => {
    const v = q.get(name);
    return v !== null && /^\d{1,5}$/.test(v) && Number(v) <= max ? Number(v) : null;
  };
  const mode = q.get("m");
  if (!(MODES as readonly (string | null)[]).includes(mode)) return null;
  const apps = whole("n", 9999);
  if (!apps) return null;
  const homebrew = whole("h", apps);
  if (homebrew === null || (mode === "pick" && homebrew !== apps)) return null;
  const checked = whole("c", homebrew);
  if (checked === null) return null;
  const openSource = whole("o", checked);
  const indie = whole("b", checked);
  if (openSource === null || indie === null) return null;

  const shown = q.get("t") ? q.get("t")!.split(",") : [];
  const tokens = new Set(index.casks.map((c) => c.token)); // a Set, so "__proto__" or "constructor" is just an unknown token
  if (shown.length > Math.min(homebrew, MAX_SHOWN) || new Set(shown).size !== shown.length || !shown.every((t) => tokens.has(t))) return null;
  const infos = shown.map((t) => gh(index, t));
  if (infos.filter(Boolean).length > checked || infos.filter((g) => g?.open_source).length > openSource || makersOf(infos).size > indie) return null;

  const d = q.get("d") ?? "";
  const at = new Date(`${d}T00:00:00Z`);
  const real = /^\d{4}-\d{2}-\d{2}$/.test(d) && !Number.isNaN(at.getTime()) && at.toISOString().slice(0, 10) === d;
  return { summary: { mode: mode as Mode, apps, homebrew, checked, openSource, indie, shown }, date: real ? d : "" };
}

function spendOf(tokens: string[], prices: Prices) {
  const items = tokens.filter((t) => Object.hasOwn(prices, t) && Number.isFinite(prices[t].year_one_usd) && prices[t].year_one_usd > 0);
  return items.length ? { total: items.reduce((sum, t) => sum + prices[t].year_one_usd, 0), items } : null;
}

const n = (x: number) => x.toLocaleString("en-US");
const day = (iso: string) => iso.slice(0, 10);

/**
 * The Your Mac card. Minted metal stock (a Collection-stage card), but the app list is the owner's, so it says
 * "Self-reported" and carries no earned tier. The dollar line covers only the shown apps with a price on file,
 * so every dollar on a shared card has a receipt.
 */
export function macCard(s: MacSummary, index: CaskIndex, prices: Prices, date: string): CardData {
  const spend = spendOf(s.shown, prices);
  const name = (t: string) => index.casks.find((c) => c.token === t)?.name ?? t;
  const src = (what: string, value: string, source: Source, field: string): Receipt => ({
    what,
    value,
    source: source.source_url.replace(/^https?:\/\//, ""),
    ...(source.source_url.includes("{") ? {} : { url: source.source_url }),
    field,
    fetched: day(source.fetched_at),
  });
  const scan = s.mode === "scan";

  return {
    slug: "your-mac",
    name: "Your Mac",
    line: scan ? "Matched to Homebrew and GitHub" : "Picked from Homebrew",
    provenance: scan ? "From a scan" : "Picked by hand",
    seal: "Your Mac · Self-reported",
    figure: spend
      ? { amount: `$${n(spend.total)}`, currency: true, label: "Est. replacement spend", note: "Free apps shown, year one" }
      : { amount: n(s.apps), currency: false, label: "Apps on this Mac" },
    stats: [
      ...(spend ? [{ value: n(s.apps), label: "Apps" }] : []),
      { value: n(s.openSource), label: `Open source of ${n(s.checked)} checked` },
      { value: n(s.indie), label: "Indie builders" },
      ...(!spend && scan ? [{ value: n(s.homebrew), label: "In Homebrew" }] : []),
    ],
    fetched: date,
    method: `Apps come from ${scan ? "a system_profiler paste" : "a list picked by hand"}, matched to Homebrew in the browser. An app is checked when its Homebrew cask links a GitHub repo (${n(Object.keys(index.github).length)} casks do); open source means that repo has a license. Apps with no linked repo are not counted either way. An indie builder is a person, or an org with under 5,000 followers.${spend ? " Replacement spend: the year-one price of the cheapest paid alternative to each free app shown; installs are not purchases." : ""}`,
    receipts: [
      { what: "Apps", value: n(s.apps), source: scan ? "Self-reported: a system_profiler paste" : "Self-reported: picked by hand", field: scan ? "third-party apps in the Applications folders" : "apps tapped in the grid", fetched: date },
      ...(scan ? [src("In Homebrew", n(s.homebrew), index.sources.casks, "apps matched by .app name")] : []),
      src("Open source", `${n(s.openSource)} of ${n(s.checked)} checked`, index.sources.github, "an SPDX license on the GitHub repo the cask links; apps with no linked repo are not checked"),
      src("Indie builders", n(s.indie), index.sources.github, "repo owner is a person, or an org with under 5,000 followers"),
      ...(spend?.items ?? []).map((t) => ({
        what: `${name(t)}: ${prices[t].alternative}`,
        value: `$${n(prices[t].year_one_usd)}`,
        source: prices[t].price_url.replace(/^https?:\/\//, ""),
        url: prices[t].price_url,
        field: prices[t].basis,
        fetched: day(prices[t].fetched_at),
      })),
    ],
  };
}
