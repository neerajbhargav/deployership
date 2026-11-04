// Keeps data/milestones.json: the day each milestone was first seen, with the facts that crossed it.
// Run from the repo root after scripts/refresh.py: `node scripts/milestones.ts`. Compares the new cards with the
// previous file; a milestone already recorded never moves, and one passed before our first read says "reached by".
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { cardSlugs, loadCard } from "../lib/cards.server.ts";
import { updateMilestones, type MilestoneFile } from "../lib/milestones.ts";

const FILE = "data/milestones.json";
const prev: MilestoneFile | null = existsSync(FILE) ? JSON.parse(readFileSync(FILE, "utf8")) : null;
const next = updateMilestones(prev, cardSlugs().map((s) => loadCard(s)!));

const count = (m: MilestoneFile | null) => Object.values(m?.milestones ?? {}).reduce((s, x) => s + Object.keys(x).length, 0);
writeFileSync(FILE, JSON.stringify(next, null, 1) + "\n");
console.log(`${count(next)} milestones on record, ${count(next) - count(prev)} new.`);
