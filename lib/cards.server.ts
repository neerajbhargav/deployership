// Reads the evidence files written by scripts/refresh.py. Server only (node:fs).
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import type { CardEvidence } from "@/lib/proof";

const DIR = join(process.cwd(), "data", "cards");

export const cardSlugs = () => readdirSync(DIR).filter((f) => f.endsWith(".json")).map((f) => f.slice(0, -5));

export function loadCard(slug: string): CardEvidence | null {
  if (!/^[a-z0-9][a-z0-9-]*$/.test(slug) || !cardSlugs().includes(slug)) return null;
  return JSON.parse(readFileSync(join(DIR, `${slug}.json`), "utf8")) as CardEvidence;
}

export const today = () => new Date().toISOString().slice(0, 10);
