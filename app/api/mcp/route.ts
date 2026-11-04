// /api/mcp: the read-only MCP connector (logic in ./mcp.ts).
import { handle } from "./mcp";

export const POST = handle;
// No server-sent event stream is offered, so GET is refused as the Streamable HTTP transport allows.
export const GET = () => new Response("This MCP endpoint takes JSON-RPC over POST.", { status: 405, headers: { Allow: "POST, OPTIONS" } });
export const OPTIONS = () =>
  new Response(null, {
    status: 204,
    headers: { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Methods": "POST, OPTIONS", "Access-Control-Allow-Headers": "content-type, accept, mcp-protocol-version, mcp-session-id" },
  });
