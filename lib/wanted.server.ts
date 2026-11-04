// Wanted board reads for pages and routes. Server only. Strangers read through the public functions, never the tables.
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import indexJson from "@/data/cask-index.json";
import pricesJson from "@/data/prices.json";
import type { BountyLink } from "@/lib/bounty";
import type { Prices } from "@/lib/mac";
import type { CaskIndex } from "@/lib/match";
import { wantedCards, wantedPrices, type Board } from "@/lib/wanted";

export const INDEX = indexJson as unknown as CaskIndex;
export const WANTED = wantedPrices(pricesJson as Prices);
export const appName = (token: string) => INDEX.casks.find((c) => c.token === token)?.name ?? token;

let anon: SupabaseClient | null = null;
function db() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return null;
  return (anon ??= createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } }));
}

/** The released board, or null when the database can't be reached (pages then say so, never show a guess). */
export async function readBoard(): Promise<Board | null> {
  const client = db();
  if (!client) return null;
  const { data, error } = await client.rpc("wanted_board");
  if (error) console.error("wanted_board failed:", error.message);
  return error ? null : (data as Board);
}

export async function readWanted() {
  const board = await readBoard();
  return board ? { board, cards: wantedCards(board, WANTED, INDEX) } : null;
}

/** Live Bounty claimed links (public.bounty_links()). Empty when the database can't be reached. */
export async function bountyLinks(): Promise<BountyLink[]> {
  const client = db();
  if (!client) return [];
  const { data, error } = await client.rpc("bounty_links");
  if (error) console.error("bounty_links failed:", error.message);
  return (data as BountyLink[] | null) ?? [];
}
