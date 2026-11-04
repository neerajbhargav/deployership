// Runs before the matched routes. Two jobs:
// 1. A shipped card its builder removed is gone at once: its proof, app, milestone, embed and render pages, plain-text pages, badge and share images answer 410.
// 2. Refresh the Supabase session cookie, so server components see a valid sign-in (the @supabase/ssr pattern).
import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { isRemoved } from "@/lib/claims";

// Cask tokens may carry a channel ("thaw@beta"), raw or URL-encoded.
const CARD = /^\/(?:p|badge|app|m|embed|render)\/([a-z0-9][a-z0-9-]*(?:(?:@|%40)[a-z0-9-]+)?)(?:\.(?:md|svg))?(?:\/|$)/i;

export async function proxy(request: NextRequest) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return NextResponse.next();

  const card = CARD.exec(request.nextUrl.pathname);
  if (card) {
    if (await isRemoved(decodeURIComponent(card[1]).toLowerCase())) return new NextResponse("This card was removed by its builder.", { status: 410, headers: { "cache-control": "no-store" } });
    return NextResponse.next();
  }

  let response = NextResponse.next({ request });
  const supabase = createServerClient(url, key, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (list, headers) => {
        for (const { name, value } of list) request.cookies.set(name, value);
        response = NextResponse.next({ request });
        for (const { name, value, options } of list) response.cookies.set(name, value, options);
        for (const [k, v] of Object.entries(headers ?? {})) response.headers.set(k, v);
      },
    },
  });
  await supabase.auth.getUser();
  return response;
}

export const config = {
  matcher: ["/p/:path*", "/badge/:path*", "/app/:path*", "/m/:path*", "/embed/:path*", "/render/:path*", "/ideas/:path*", "/i/:path*", "/auth/:path*", "/unshipped"],
};
