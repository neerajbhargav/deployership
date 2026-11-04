// Cards a builder asked us to remove. Every page that lists or shows a card asks here first.
// The store is the claims table (lib/claims.ts); proxy.ts answers 410 on the single-card routes.
export { isRemoved, removedSlugs } from "@/lib/claims";
