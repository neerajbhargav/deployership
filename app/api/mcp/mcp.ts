// Read-only MCP server over the collection: JSON-RPC 2.0 over Streamable HTTP, one JSON response per POST, no sessions.
// Tools return facts with their receipts (source URL, field, read time). Never a verdict on an app (DECISIONS.md #39).
// Relative imports, so node --test can load it.
import { cardSlugs, loadCard, today } from "../../../lib/cards.server.ts";
import { removedSlugs } from "../../../lib/claims.ts";
import { TIER_NAME } from "../../../lib/evidence.ts";
import { proofCard, type CardEvidence } from "../../../lib/proof.ts";

const VERSIONS = ["2025-11-25", "2025-06-18", "2025-03-26"]; // newest first
const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "content-type, accept, mcp-protocol-version, mcp-session-id",
};
const INSTRUCTIONS =
  "Deployership checks Mac apps against public evidence: Homebrew install analytics, GitHub releases and a homepage check. " +
  "Every number comes with the URL it was read from and when. Quote the facts and their sources. " +
  "The card tier is earned from fixed rules, and tier_verifies says exactly what it checked; it is not a recommendation.";

const TOOLS = [
  {
    name: "search_apps",
    title: "Search apps",
    description: "Find apps in the Deployership collection by name, maker or what they do. Returns each app's earned tier, what the tier verifies, and its headline numbers with sources.",
    inputSchema: {
      type: "object",
      properties: {
        query: { type: "string", description: 'Words to match, like "speech to text" or "clipboard". Empty lists every app.' },
        limit: { type: "integer", minimum: 1, maximum: 50, description: "Most apps to return. Default 10." },
      },
      additionalProperties: false,
    },
    annotations: { readOnlyHint: true, openWorldHint: false },
  },
  {
    name: "get_card",
    title: "Get an app's card",
    description: "Every fact on one app's card, each with its source URL, the field read and when it was read, plus the earned tier and what it verifies.",
    inputSchema: {
      type: "object",
      properties: { slug: { type: "string", description: 'The app\'s slug from search_apps, like "handy".' } },
      required: ["slug"],
      additionalProperties: false,
    },
    annotations: { readOnlyHint: true, openWorldHint: false },
  },
];

function summary(e: CardEvidence, origin: string) {
  const { data, tier, reasons } = proofCard(e, today());
  return {
    slug: e.slug,
    name: e.name,
    maker: data.maker,
    description: e.desc,
    repo: `https://github.com/${e.repo}`,
    homepage: e.homepage,
    tier: tier ? TIER_NAME[tier] : "Not verified",
    tier_verifies: reasons,
    proof_page: `${origin}/p/${e.slug}`,
    receipts: data.receipts.map((r) => ({ what: r.what, value: r.value, source_url: r.url, field: r.field, read_on: r.fetched })),
    claim_or_remove: data.claimUrl,
  };
}

function call(name: string, args: Record<string, unknown>, origin: string, removed: Set<string>) {
  if (name === "search_apps") {
    const words = String(args.query ?? "").toLowerCase().split(/\s+/).filter(Boolean);
    const limit = Math.min(50, Math.max(1, Number.isInteger(args.limit) ? (args.limit as number) : 10));
    const apps = cardSlugs()
      .filter((slug) => !removed.has(slug))
      .map(loadCard)
      .filter((e): e is CardEvidence => !!e)
      .filter((e) => {
        const hay = [e.slug, e.name, e.desc, e.repo, e.maker.login, e.maker.name].join(" ").toLowerCase();
        return words.every((w) => hay.includes(w));
      })
      .sort((a, b) => a.name.localeCompare(b.name))
      .slice(0, limit)
      .map((e) => summary(e, origin));
    return { apps };
  }
  const e = loadCard(String(args.slug ?? ""));
  if (!e || removed.has(e.slug)) return null;
  return {
    ...summary(e, origin),
    facts: Object.entries(e.facts).map(([fact, f]) => ({ name: fact, value: f.value, source_url: f.source_url, field: f.field, fetched_at: f.fetched_at, ...(f.note && { note: f.note }) })),
    evidence_fetched_at: e.fetched_at,
    plain_text: `${origin}/p/${e.slug}.md`,
  };
}

type Msg = { jsonrpc?: unknown; id?: string | number | null; method?: unknown; params?: Record<string, unknown> };
const json = (body: unknown, status = 200) => Response.json(body, { status, headers: CORS });
const fail = (id: Msg["id"], code: number, message: string, status = 200) => json({ jsonrpc: "2.0", id: id ?? null, error: { code, message } }, status);

export async function handle(req: Request): Promise<Response> {
  let m: Msg;
  try {
    m = await req.json();
  } catch {
    return fail(null, -32700, "Parse error: the body is not JSON.", 400);
  }
  if (!m || typeof m !== "object" || Array.isArray(m)) return fail(null, -32600, "Send one JSON-RPC message per request.", 400);
  if (m.id === undefined || typeof m.method !== "string") return new Response(null, { status: 202, headers: CORS }); // a notification or a response
  const ok = (result: unknown) => json({ jsonrpc: "2.0", id: m.id, result });
  const p = m.params ?? {};
  const origin = new URL(req.url).origin;

  switch (m.method) {
    case "initialize":
      return ok({
        protocolVersion: VERSIONS.includes(String(p.protocolVersion)) ? p.protocolVersion : VERSIONS[0],
        capabilities: { tools: { listChanged: false } },
        serverInfo: { name: "deployership", title: "Deployership", version: "0.1.0" },
        instructions: INSTRUCTIONS,
      });
    case "ping":
      return ok({});
    case "tools/list":
      return ok({ tools: TOOLS });
    case "tools/call": {
      const name = String(p.name ?? "");
      if (!TOOLS.some((t) => t.name === name)) return fail(m.id, -32602, `Unknown tool: ${name}`);
      const args = p.arguments && typeof p.arguments === "object" ? (p.arguments as Record<string, unknown>) : {};
      const out = call(name, args, origin, await removedSlugs());
      if (!out) return ok({ content: [{ type: "text", text: `No card for "${String(args.slug)}". Use search_apps to find a slug.` }], isError: true });
      return ok({ content: [{ type: "text", text: JSON.stringify(out) }], structuredContent: out });
    }
    default:
      return fail(m.id, -32601, `Method not found: ${m.method}`);
  }
}
