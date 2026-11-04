// Flat 1200x630 render of a shared Your Mac card: the link preview on X and the PNG download.
// Same approach as /u/og (Satori: flexbox only, no blend modes), on the card's brushed-steel stock.
import { ImageResponse } from "next/og";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import indexJson from "@/data/cask-index.json";
import pricesJson from "@/data/prices.json";
import type { CaskIndex } from "@/lib/match";
import { decodeMacShare, macCard, type Prices } from "@/lib/mac";

const index = indexJson as unknown as CaskIndex;
const prices = pricesJson as Prices;
const font = (file: string) => readFile(join(process.cwd(), "assets/fonts", file));

const INK = "#343533";
const ENGRAVE = "0 1px 0 rgba(255,255,255,0.28), 0 -1px 0 rgba(0,0,0,0.3)";
const SHOW = 5; // app names on the image; the rest are counted

export async function GET(req: Request) {
  const shared = decodeMacShare(new URL(req.url).searchParams, index);
  if (!shared) return new Response("This card link is not valid.", { status: 400 });
  const { summary } = shared;
  const card = macCard(summary, index, prices, shared.date);
  const names = summary.shown.map((t) => index.casks.find((c) => c.token === t)?.name ?? t);
  const shownLine = names.length ? `${names.slice(0, SHOW).join(", ")}${names.length > SHOW ? ` and ${names.length - SHOW} more` : ""}` : null;
  const [serif, serifBold, sans, sansMedium, mono] = await Promise.all([
    font("bodoni-moda-latin-500-normal.woff"),
    font("bodoni-moda-latin-600-normal.woff"),
    font("zen-kaku-gothic-new-latin-400-normal.woff"),
    font("zen-kaku-gothic-new-latin-500-normal.woff"),
    font("ibm-plex-mono-latin-500-normal.woff"),
  ]);
  const corner = { fontFamily: "Mono", fontSize: 13, letterSpacing: 2.4, textShadow: ENGRAVE } as const;

  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center", background: "#e8e8e5" }}>
        <div
          style={{
            width: 900,
            height: 567,
            borderRadius: 33,
            background: "linear-gradient(101deg, #5d5f5d 0%, #8a8c88 26%, #c3c4c0 50%, #8a8c88 74%, #5d5f5d 100%)",
            boxShadow: "0 3px 6px rgba(18,20,24,0.16), 0 24px 48px -10px rgba(18,20,24,0.32), inset 0 2px 3px rgba(255,255,255,0.3)",
            color: INK,
            display: "flex",
            flexDirection: "column",
            justifyContent: "space-between",
            padding: "46px 58px 40px",
            position: "relative",
            fontFamily: "Sans",
          }}
        >
          <div style={{ position: "absolute", top: 21, left: 21, right: 21, bottom: 21, borderRadius: 19, border: "1px solid rgba(0,0,0,0.14)", display: "flex" }} />

          <div style={{ display: "flex", justifyContent: "space-between", ...corner }}>
            <span>DEPLOYERSHIP</span>
            <span>{card.provenance!.toUpperCase()}</span>
          </div>

          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <div style={{ display: "flex", alignItems: "center", gap: 28 }}>
              <div
                style={{
                  width: 96,
                  height: 96,
                  borderRadius: 48,
                  background: "radial-gradient(circle at 40% 35%, #c3c4c0, #8a8c88 70%, #6f716e)",
                  border: "1.5px solid rgba(0,0,0,0.14)",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  fontFamily: "Serif",
                  fontSize: 52,
                  textShadow: ENGRAVE,
                }}
              >
                Y
              </div>
              <div style={{ display: "flex", flexDirection: "column" }}>
                <span style={{ fontFamily: "Serif", fontSize: 60, lineHeight: 1, textShadow: ENGRAVE }}>{card.name}</span>
                <span style={{ fontSize: 18, marginTop: 8, textShadow: ENGRAVE }}>{card.line}</span>
              </div>
            </div>
            <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-end" }}>
              <span style={{ fontFamily: "Serif", fontWeight: 600, fontSize: 84, lineHeight: 0.9, textShadow: ENGRAVE }}>{card.figure.amount}</span>
              <span style={{ fontFamily: "SansMedium", fontSize: 18, marginTop: 14, textShadow: ENGRAVE }}>{card.figure.label}</span>
            </div>
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
            <div style={{ display: "flex", gap: 44 }}>
              {card.stats.map((s) => (
                <div key={s.label} style={{ display: "flex", flexDirection: "column" }}>
                  <span style={{ fontFamily: "Serif", fontWeight: 600, fontSize: 40, lineHeight: 1, textShadow: ENGRAVE }}>{s.value}</span>
                  <span style={{ fontSize: 16, marginTop: 8, textShadow: ENGRAVE }}>{s.label}</span>
                </div>
              ))}
            </div>
            {shownLine && <span style={{ fontSize: 17, maxWidth: 640, textShadow: ENGRAVE }}>{shownLine}</span>}
          </div>

          <div style={{ display: "flex", justifyContent: "space-between", ...corner }}>
            <span>WHAT&apos;S ON YOURS?</span>
            <span>{card.seal!.toUpperCase()}</span>
          </div>

          <div
            style={{
              position: "absolute",
              right: 58,
              bottom: 82,
              width: 104,
              height: 104,
              borderRadius: 52,
              background: "linear-gradient(135deg, #c9ccd0, #f7f8f8 18%, #9fa4aa 34%, #eef0f1 52%, #a8adb3 70%, #f4f5f6 86%, #c9ccd0)",
              boxShadow: "inset 0 2px 3px rgba(255,255,255,0.6), inset 0 -3px 5px rgba(0,0,0,0.25), 0 3px 7px rgba(0,0,0,0.22)",
              border: "1px solid rgba(0,0,0,0.2)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontFamily: "Serif",
              fontSize: 40,
              color: "rgba(0,0,0,0.5)",
            }}
          >
            D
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
