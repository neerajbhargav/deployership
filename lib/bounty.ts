// "Bounty claimed" milestone (PRODUCT.md piece 8, docs/WANTED-RULES.md rule 7): a claimed shipped card, linked by its
// builder to a Wanted card, that shows an OSI license. A milestone, never money: nothing is paid, held or promised.
// Pure. Records match lane E's milestone shape (lib/milestones.ts: id "bounty-claimed", Reached with Proof receipts).
import type { Price } from "./mac.ts"; // relative, so node --test can load it
import type { CaskIndex } from "./match.ts";
import { OSI, type CardEvidence } from "./proof.ts";

/** One row of public.bounty_links(): live links on cards whose claim still stands. */
export type BountyLink = { slug: string; wanted_token: string; linked_at: string; claim_source_url: string; claim_checked_at: string };
export type Proof = { what: string; value: unknown; source_url: string; field: string; fetched_at: string; note?: string };
export type BountyMilestone = { slug: string; id: "bounty-claimed"; reached: { first_seen: string; after: null; receipts: Proof[] } };

/** Re-checked against the card's current evidence each time: a license change takes the milestone away. */
export function bountyMilestones(links: BountyLink[], load: (slug: string) => CardEvidence | null, wp: Map<string, Price>, index: CaskIndex): BountyMilestone[] {
  const names = new Map(index.casks.map((c) => [c.token, c.name]));
  return links.flatMap((l) => {
    const card = load(l.slug);
    const license = card?.facts.license;
    if (!card || !license || !OSI.test(license.value ?? "") || !wp.has(l.wanted_token) || !names.has(l.wanted_token)) return [];
    return [
      {
        slug: l.slug,
        id: "bounty-claimed" as const,
        reached: {
          first_seen: l.linked_at.slice(0, 10),
          after: null, // the link itself is the event; there is no earlier read below it
          receipts: [
            { what: "Claimed by its builder", value: card.repo, source_url: l.claim_source_url, field: "owner.login or permissions.admin, for the signed-in GitHub account", fetched_at: l.claim_checked_at },
            { what: "License", ...license },
            {
              what: "Linked to a Wanted card",
              value: names.get(l.wanted_token)!,
              source_url: `/wanted/${l.wanted_token}`,
              field: "linked by the card's builder",
              fetched_at: l.linked_at,
              note: "The builder's own link. It is a milestone; no money is involved in any form.",
            },
          ],
        },
      },
    ];
  });
}
