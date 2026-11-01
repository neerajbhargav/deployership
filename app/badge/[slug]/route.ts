// /badge/<slug>.svg (rewritten here): a README badge with the card's earned tier.
import type { Tier } from "@/components/Card";
import { TIER_NAME } from "@/lib/evidence";
import { loadCard, today } from "@/lib/cards.server";
import { proofCard } from "@/lib/proof";

const FILL: Record<Tier, string> = {
  common: "#8a8c88",
  foil: "#a9adb2",
  holo: "#9fb2c8",
  gold: "#b8964f",
  secret: "#6b5bd6",
  unminted: "#9a978f",
};

export async function GET(_req: Request, { params }: { params: Promise<{ slug: string }> }) {
  const e = loadCard((await params).slug);
  if (!e) return new Response("No card with that name.", { status: 404 });
  const { tier } = proofCard(e, today());
  const left = "deployership";
  const right = tier ? TIER_NAME[tier] : "not verified";
  const w = (s: string) => Math.round(s.length * 6.6 + 14); // ponytail: width from character count, fine for these fixed words
  const lw = w(left);
  const rw = w(right);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${lw + rw}" height="20" role="img" aria-label="${left}: ${right}"><title>${left}: ${right}</title><rect width="${lw + rw}" height="20" rx="3" fill="#2a2b2e"/><rect x="${lw}" width="${rw}" height="20" rx="3" fill="${FILL[tier ?? "unminted"]}"/><rect x="${lw}" width="4" height="20" fill="${FILL[tier ?? "unminted"]}"/><g fill="#fff" font-family="Verdana,Geneva,sans-serif" font-size="11" text-anchor="middle"><text x="${lw / 2}" y="14">${left}</text><text x="${lw + rw / 2}" y="14">${right}</text></g></svg>`;
  return new Response(svg, { headers: { "Content-Type": "image/svg+xml", "Cache-Control": "public, max-age=3600" } });
}
