// Reads the evidence files written by scripts/refresh.py. Server only (node:fs).
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import type { Price } from "@/lib/mac";
import type { CardEvidence } from "@/lib/proof";

const DIR = join(process.cwd(), "data", "cards");
// Replacement prices by cask token (data/prices.json). "wanted:" keys are the Wanted board's own prices, never used here.
let prices: Record<string, Price> | null = null;
const priceFor = (slug: string): Price | undefined => {
  prices ??= JSON.parse(readFileSync(join(process.cwd(), "data", "prices.json"), "utf8")) as Record<string, Price>;
  return Object.hasOwn(prices, slug) && !slug.includes(":") ? prices[slug] : undefined;
};

export const cardSlugs = () => readdirSync(DIR).filter((f) => f.endsWith(".json")).map((f) => f.slice(0, -5));

export function loadCard(raw: string): CardEvidence | null {
  // Cask tokens can carry a channel, e.g. "thaw@beta"; the router may hand it over URL-encoded.
  let slug: string;
  try {
    slug = decodeURIComponent(raw);
  } catch {
    return null;
  }
  if (!/^[a-z0-9][a-z0-9-]*(@[a-z0-9-]+)?$/.test(slug) || !cardSlugs().includes(slug)) return null;
  const e = JSON.parse(readFileSync(join(DIR, `${slug}.json`), "utf8")) as CardEvidence;
  const price = priceFor(slug);
  return price ? { ...e, replacement: price } : e;
}

export const today = () => new Date().toISOString().slice(0, 10);
