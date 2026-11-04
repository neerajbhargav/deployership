// Server-side reads for the collection pages: cards minus removals, the Series file, the milestone record.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { cardSlugs, loadCard } from "@/lib/cards.server";
import type { SeriesFile } from "@/lib/collection";
import { MILESTONES, type MilestoneFile, type MilestoneId } from "@/lib/milestones";
import type { CardEvidence } from "@/lib/proof";
import { isRemoved, removedSlugs } from "@/lib/removed";

const read = <T,>(file: string): T => JSON.parse(readFileSync(join(process.cwd(), "data", file), "utf8"));

/** Every card its builder has not asked us to remove. */
export async function shownCards(): Promise<CardEvidence[]> {
  const cards = cardSlugs().map((s) => loadCard(s)!);
  const removed = await removedSlugs();
  return cards.filter((e) => !removed.has(e.slug));
}

/** One card, or null when there is no such card or it was removed. */
export async function shownCard(slug: string): Promise<CardEvidence | null> {
  const e = loadCard(slug);
  return e && !(await isRemoved(e.slug)) ? e : null;
}

export const seriesFile = () => read<SeriesFile>("series1.json");
export const milestoneFile = () => read<MilestoneFile>("milestones.json");

/** A GitHub owner's cards, matched without case (logins are case-insensitive). */
export async function ownerCards(owner: string): Promise<CardEvidence[]> {
  const o = owner.toLowerCase();
  return (await shownCards()).filter((e) => e.maker.login.toLowerCase() === o);
}

export const owners = async () => [...new Set((await shownCards()).map((e) => e.maker.login))];

/** A milestone record and its card, or null when the card is unknown, removed or never reached it. */
export async function shownMilestone(slug: string, id: string) {
  const e = await shownCard(slug);
  if (!e || !Object.hasOwn(MILESTONES, id)) return null;
  const r = milestoneFile().milestones[e.slug]?.[id as MilestoneId];
  return r ? { e, id: id as MilestoneId, r } : null;
}

export async function milestoneParams() {
  const shown = new Set((await shownCards()).map((e) => e.slug));
  return Object.entries(milestoneFile().milestones).flatMap(([slug, m]) => (shown.has(slug) ? Object.keys(m).map((milestone) => ({ slug, milestone })) : []));
}
