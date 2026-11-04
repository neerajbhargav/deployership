// Flat 1200x630 render of a shared Unshipped card (one project in progress): the link preview on X and the PNG download.
// Satori draws flexbox only and no blend modes, so this is the card face-on, without tilt or light.
import { ImageResponse } from "next/og";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { decodeShare, unshippedCard } from "@/lib/unshipped";

const font = (file: string) => readFile(join(process.cwd(), "assets/fonts", file));

const INK = "#6f6c65";
const STOCK = "#d8d6d0";
const DEBOSS = "0 1px 0 rgba(255,255,255,0.75), 0 -1px 0 rgba(0,0,0,0.1)";

export async function GET(req: Request) {
  const url = new URL(req.url);
  const code = url.searchParams.get("c") ?? "";
  const d = url.searchParams.get("d") ?? "";
  const s = decodeShare(code);
  if (!s) return new Response("This card link is not valid.", { status: 400 });
  // The card's own date, if it is a real day not before the project started; otherwise the image shows no day count.
  const date = /^\d{4}-\d{2}-\d{2}$/.test(d) && d >= s.firstMentioned && d <= new Date().toISOString().slice(0, 10) ? d : "";
  const card = unshippedCard(s, { source: "", date });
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
            <span>SELF-REPORTED</span>
          </div>

          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <div style={{ display: "flex", alignItems: "center", gap: 28 }}>
              <div
                style={{
                  width: 96,
                  height: 96,
                  borderRadius: 48,
                  background: "linear-gradient(180deg, #cfcdc7, #dddbd5)",
                  border: "1.5px solid rgba(0,0,0,0.07)",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  fontFamily: "Serif",
                  fontSize: 52,
                  textShadow: DEBOSS,
                }}
              >
                {card.name[0]}
              </div>
              <div style={{ display: "flex", flexDirection: "column" }}>
                <span style={{ fontFamily: "Serif", fontSize: 60, lineHeight: 1, textShadow: DEBOSS }}>{card.name}</span>
                <span style={{ fontSize: 18, marginTop: 8, textShadow: DEBOSS }}>{card.line}</span>
              </div>
            </div>
            <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-end" }}>
              <span style={{ fontFamily: "Serif", fontWeight: 600, fontSize: 84, lineHeight: 0.9, textShadow: DEBOSS }}>{card.figure.amount}</span>
              <span style={{ fontFamily: "SansMedium", fontSize: 18, marginTop: 14, textShadow: DEBOSS }}>{card.figure.label}</span>
              {card.figure.note && <span style={{ fontSize: 15, marginTop: 6, textShadow: DEBOSS }}>{card.figure.note}</span>}
            </div>
          </div>

          <div style={{ display: "flex", gap: 36 }}>
            {card.stats.map((st) => (
              <div key={st.label} style={{ display: "flex", flexDirection: "column" }}>
                <span style={{ fontFamily: "Serif", fontWeight: 600, fontSize: 30, lineHeight: 1.1, textShadow: DEBOSS }}>{st.value}</span>
                <span style={{ fontSize: 15, marginTop: 6, textShadow: DEBOSS }}>{st.label}</span>
              </div>
            ))}
          </div>

          <div style={{ display: "flex", justifyContent: "space-between", ...corner }}>
            <span>NOT YET SHIPPED</span>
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
      headers: { "Cache-Control": "public, max-age=31536000, immutable" },
    },
  );
}
