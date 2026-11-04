// Flat 1200x630 render of a published idea card: the link preview on X. Same stock and type as app/u/og/route.tsx.
// Read through public.idea_card(), so a hidden title or an unpublished idea never reaches the image.
import { ImageResponse } from "next/og";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { createClient } from "@supabase/supabase-js";
import { fromCardRow, ideaCard } from "@/lib/ideas";

const font = (file: string) => readFile(join(process.cwd(), "assets/fonts", file));

const INK = "#6f6c65";
const STOCK = "#d8d6d0";
const DEBOSS = "0 1px 0 rgba(255,255,255,0.75), 0 -1px 0 rgba(0,0,0,0.1)";

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key || !/^[0-9a-f-]{36}$/.test(id)) return new Response("Not found", { status: 404 });
  const { data } = await createClient(url, key, { auth: { persistSession: false } }).rpc("idea_card", { p_id: id });
  if (!data?.[0]) return new Response("Not found", { status: 404 });
  const idea = fromCardRow(data[0]);
  const card = ideaCard(idea, new Date());

  const [serif, serifBold, sans, sansMedium, mono] = await Promise.all([
    font("bodoni-moda-latin-500-normal.woff"),
    font("bodoni-moda-latin-600-normal.woff"),
    font("zen-kaku-gothic-new-latin-400-normal.woff"),
    font("zen-kaku-gothic-new-latin-500-normal.woff"),
    font("ibm-plex-mono-latin-500-normal.woff"),
  ]);
  const corner = { fontFamily: "Mono", fontSize: 13, letterSpacing: 2.4, textShadow: DEBOSS } as const;

  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center", background: "#e8e8e5" }}>
        <div
          style={{
            width: 900,
            height: 567,
            borderRadius: 33,
            background: `linear-gradient(101deg, #d2d0ca, ${STOCK} 40%, #dedcd6 70%, #d2d0ca)`,
            boxShadow: "0 3px 6px rgba(18,20,24,0.12), 0 24px 48px -10px rgba(18,20,24,0.28), inset 0 2px 3px rgba(255,255,255,0.6)",
            color: INK,
            display: "flex",
            flexDirection: "column",
            justifyContent: "space-between",
            padding: "46px 58px 40px",
            position: "relative",
            fontFamily: "Sans",
          }}
        >
          <div style={{ position: "absolute", top: 21, left: 21, right: 21, bottom: 21, borderRadius: 19, border: "1px solid rgba(0,0,0,0.08)", display: "flex" }} />

          <div style={{ display: "flex", justifyContent: "space-between", ...corner }}>
            <span>DEPLOYERSHIP</span>
            <span>{card.provenance!.toUpperCase()}</span>
          </div>

          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 32 }}>
            <div style={{ display: "flex", flexDirection: "column", flex: 1, minWidth: 0 }}>
              {idea.title === null ? (
                <div style={{ width: 300, height: 44, borderRadius: 6, background: INK, opacity: 0.22, display: "flex" }} />
              ) : (
                <span style={{ fontFamily: "Serif", fontSize: idea.title.length > 28 ? 46 : 58, lineHeight: 1.02, textShadow: DEBOSS }}>{idea.title}</span>
              )}
              {card.line && <span style={{ fontSize: 19, marginTop: 12, lineHeight: 1.3, textShadow: DEBOSS }}>{card.line}</span>}
            </div>
            <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-end" }}>
              <span style={{ fontFamily: "Serif", fontWeight: 600, fontSize: 84, lineHeight: 0.9, textShadow: DEBOSS }}>{card.figure.amount}</span>
              <span style={{ fontFamily: "SansMedium", fontSize: 18, marginTop: 14, textShadow: DEBOSS }}>{card.figure.label}</span>
            </div>
          </div>

          <div style={{ display: "flex", gap: 64 }}>
            {card.stats.map((f) => (
              <div key={f.label} style={{ display: "flex", flexDirection: "column" }}>
                <span style={{ fontFamily: "Serif", fontWeight: 600, fontSize: 30, lineHeight: 1, whiteSpace: "nowrap", textShadow: DEBOSS }}>{f.value}</span>
                <span style={{ fontSize: 15, marginTop: 8, textShadow: DEBOSS }}>{f.label}</span>
              </div>
            ))}
          </div>

          <div style={{ display: "flex", justifyContent: "space-between", ...corner }}>
            <span>WOULD YOU USE IT?</span>
            <span>UNMINTED</span>
          </div>
        </div>
      </div>
    ),
    {
      width: 1200,
      height: 630,
      fonts: [
        { name: "Serif", data: serif, weight: 500 },
        { name: "Serif", data: serifBold, weight: 600 },
        { name: "Sans", data: sans, weight: 400 },
        { name: "SansMedium", data: sansMedium, weight: 500 },
        { name: "Mono", data: mono, weight: 500 },
      ],
      // Short: unpublishing or hiding the title must reach new previews quickly.
      headers: { "Cache-Control": "public, max-age=60" },
    },
  );
}
