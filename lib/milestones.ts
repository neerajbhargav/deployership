// Milestone cards (docs/CARD-SYSTEM.md): thresholds crossed, read from the same evidence as the card.
// Pure: scripts/milestones.ts keeps data/milestones.json with it, and the pages read that file.
import type { CardData } from "@/components/Card";
import { receipt } from "./collection.ts"; // relative, so node --test can load it
import { claimUrl, proofCard, type CardEvidence, type Fact } from "./proof.ts";

// "bounty-claimed" waits for the Wanted board (wave 3): it has no detector yet.
export type MilestoneId = "v1" | "one-year" | "10k-installs" | "1m-downloads" | "bounty-claimed";

export const MILESTONES: Record<MilestoneId, { title: string; line: string; seal: string; threshold: string }> = {
  v1: { title: "Version 1.0", line: "Version 1.0 or later shipped", seal: "Milestone · v1.0", threshold: "1.0" },
  "one-year": { title: "One year alive", line: "A year since the first release, and live", seal: "Milestone · One year", threshold: "365 days" },
  "10k-installs": { title: "10K installs", line: "10,000 Homebrew installs in 12 months", seal: "Milestone · 10K installs", threshold: "10,000" },
  "1m-downloads": { title: "1M downloads", line: "1,000,000 release downloads", seal: "Milestone · 1M downloads", threshold: "1,000,000" },
  "bounty-claimed": { title: "Bounty claimed", line: "A Wanted card, built in the open", seal: "Milestone · Bounty", threshold: "" },
};

/** A fact as read on the day the milestone was first seen. */
export type Proof = Fact<unknown> & { what: string };
/** after: the last read that was below the threshold. null: it was already passed when we first looked. */
export type Reached = { first_seen: string; after: string | null; receipts: Proof[] };
export type MilestoneFile = {
  milestones: Record<string, Partial<Record<MilestoneId, Reached>>>;
  /** Per card, the last read and the milestones it showed as not yet reached. */
  below: Record<string, { on: string; ids: MilestoneId[] }>;
};

const day = (iso: string) => iso.slice(0, 10);
const days = (from: string, to: string) => Math.round((Date.parse(to) - Date.parse(from)) / 86_400_000);
const proof = (what: string, fact: Fact<unknown>, value: unknown = fact.value): Proof => ({ what, ...fact, value });
// Stable versions only: "1.8", "v1.7.4". Prereleases ("4.4.0-beta.6") and calendar versions ("2026.4") say nothing about 1.0.
const major = (v: string | null | undefined) => {
  const m = /^v?(\d+)\.\d+(\.\d+)*$/.exec(v ?? "");
  return m && +m[1] < 1900 ? +m[1] : null;
};

// Each detector: the receipts when reached, "below" when the evidence shows it is not, null when it cannot tell.
type Detector = (e: CardEvidence) => Proof[] | "below" | null;
const DETECT: Record<Exclude<MilestoneId, "bounty-claimed">, Detector> = {
  v1: ({ facts: f }) => {
    const seen = [
      ["Mac App Store version", f.app_store, f.app_store?.value.version],
      ["Update feed version", f.sparkle, f.sparkle?.value.version],
    ] as const;
    const known = seen.filter(([, , v]) => major(v) !== null);
    const hit = known.filter(([, , v]) => major(v)! >= 1);
    if (hit.length) return hit.map(([what, fact, v]) => proof(what, fact!, v));
    return known.length ? "below" : null;
  },
  "one-year": (e) => {
    const f = e.facts;
    const first = f.first_release.value ? proof("First release", f.first_release) : f.oldest_release_seen.value ? proof("Oldest release read", { ...f.oldest_release_seen, note: "the first release is older" }) : null;
    if (!first) return null;
    const age = days(first.value as string, day(e.fetched_at));
    // "Alive": the card was verified live on the day it was read (the same check as its tier).
    if (age >= 365 && proofCard(e, day(e.fetched_at)).tier) return [first, proof("Homepage", f.homepage_status)];
    // Old releases can be deleted (AltTab keeps 22, from 2026, in a 2019 repo), so "below" also needs a young repo.
    return f.first_release.value && age < 365 && days(f.created_at.value, day(e.fetched_at)) < 365 ? "below" : null;
  },
  "10k-installs": ({ facts: f }) => {
    const v = f.installs_365d.value;
    if (v === null) return null;
    return v >= 10_000 ? [proof("Homebrew installs, 12 months", f.installs_365d)] : "below";
  },
  "1m-downloads": ({ facts: f }) => {
    if (f.release_downloads.value >= 1_000_000) return [proof("Release downloads", f.release_downloads)];
    // With 100+ releases only the latest were read, so the total is a floor: it can't show "below".
    return f.first_release.value ? "below" : null;
  },
};

export function milestonesOf(e: CardEvidence): { reached: { id: MilestoneId; receipts: Proof[] }[]; below: MilestoneId[] } {
  const reached: { id: MilestoneId; receipts: Proof[] }[] = [];
  const below: MilestoneId[] = [];
  for (const [id, detect] of Object.entries(DETECT) as [MilestoneId, Detector][]) {
    const r = detect(e);
    if (r === "below") below.push(id);
    else if (r) reached.push({ id, receipts: r });
  }
  return { reached, below };
}

/** The next data/milestones.json: records first-seen milestones and never moves one already recorded. */
export function updateMilestones(prev: MilestoneFile | null, cards: CardEvidence[]): MilestoneFile {
  const milestones = structuredClone(prev?.milestones ?? {});
  const below = structuredClone(prev?.below ?? {});
  for (const e of cards) {
    const on = day(e.fetched_at);
    const was = prev?.below[e.slug];
    const now = milestonesOf(e);
    const mine = (milestones[e.slug] ??= {});
    for (const { id, receipts } of now.reached)
      mine[id] ??= { first_seen: on, after: was?.ids.includes(id) && was.on < on ? was.on : null, receipts };
    if (!Object.keys(mine).length) delete milestones[e.slug];
    below[e.slug] = { on, ids: now.below };
  }
  const sorted = <T,>(o: Record<string, T>) => Object.fromEntries(Object.entries(o).sort(([a], [b]) => (a < b ? -1 : 1)));
  return { milestones: sorted(milestones), below: sorted(below) };
}

export const reachedLabel = (r: Reached) => (r.after ? `Reached between ${r.after} and ${r.first_seen}` : `Reached by ${r.first_seen}`);

const fmt = (p: Proof) => (p.what === "Homepage" ? `HTTP ${p.value}` : typeof p.value === "number" ? p.value.toLocaleString("en-US") : String(p.value));

/** The milestone card: the fact that crossed the threshold, as it read on the day it was first seen. */
export function milestoneCard(e: CardEvidence, maker: string, id: MilestoneId, r: Reached): CardData {
  const m = MILESTONES[id];
  const lead = r.receipts[0];
  return {
    slug: e.slug, // the app's own metal and serial: a milestone is a stamp on that card
    name: e.name,
    maker,
    line: m.line,
    figure: { amount: fmt(lead), currency: false, label: lead.what },
    stats: [
      ...(r.after ? [{ value: r.after, label: "Not yet on" }, { value: r.first_seen, label: "Reached by" }] : [{ value: r.first_seen, label: "Reached by" }]),
      ...(m.threshold ? [{ value: m.threshold, label: "Threshold" }] : []),
    ],
    stamp: m.title,
    seal: m.seal,
    fetched: r.first_seen,
    method: r.after
      ? "Below the threshold on the earlier read, past it on the later one."
      : "It was already past the threshold when Deployership first read this app, so the exact day is not known.",
    receipts: r.receipts.map((p) => receipt(p.what, fmt(p), p)),
    claimUrl: claimUrl(e.slug),
  };
}
