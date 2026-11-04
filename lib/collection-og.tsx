// Link previews for builder and milestone cards: the credential face-on and flat, in the same finishes as
// app/p/[slug]/opengraph-image.tsx (Satori draws no blend modes or 3D).
import { ImageResponse } from "next/og";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import type { EarnedTier } from "@/lib/evidence";

export const OG_SIZE = { width: 1200, height: 630 };

const font = (file: string) => readFile(join(process.cwd(), "assets/fonts", file));

// Shadow, body, highlight, engraving: the palettes of components/card.css.
const METAL: Record<EarnedTier | "unminted", [string, string, string, string]> = {
  common: ["#5d5f5d", "#8a8c88", "#c3c4c0", "#343533"],
  foil: ["#9a9ea3", "#c6c9cc", "#f2f3f3", "#4a4e53"],
  holo: ["#a2a7af", "#cbd0d6", "#f4f6f8", "#474d56"],
  gold: ["#977544", "#cfae78", "#f6e5bd", "#5c421c"],
  secret: ["#0e0f11", "#222428", "#4c5058", "#a9adb4"],
  unminted: ["#d2d0ca", "#d8d6d0", "#dedcd6", "#6f6c65"],
};

export type OgCard = {
  finish: EarnedTier | "unminted";
  corner: string; // top right
  name: string;
  maker: string;
  line: string;
  amount: string;
  label: string;
  stats: { value: string; label: string }[];
  foot: [string, string]; // bottom left, bottom right
  seal: string;
};

export async function ogCard(c: OgCard) {
  const [m1, m2, m3, ink] = METAL[c.finish];
  const dark = c.finish === "secret";
  const cut = dark ? "0 -1px 0 rgba(0,0,0,0.7)" : "0 1px 0 rgba(255,255,255,0.5), 0 -1px 0 rgba(0,0,0,0.2)";
  const [serif, serifBold, sans, mono] = await Promise.all([
    font("bodoni-moda-latin-500-normal.woff"),
    font("bodoni-moda-latin-600-normal.woff"),
    font("zen-kaku-gothic-new-latin-500-normal.woff"),
    font("ibm-plex-mono-latin-500-normal.woff"),
  ]);
  const corner = { fontFamily: "Mono", fontSize: 13, letterSpacing: 2.4 } as const;
  const seal =
    c.finish === "secret"
      ? "linear-gradient(135deg, #ff9aa2, #ffd59a, #f6f7a0, #a6f0c0, #9ad8ff, #c5a6ff)"
      : c.finish === "gold"
        ? "linear-gradient(135deg, #b8934f, #fbe9b7, #a7843f, #f6dd9c)"
        : "linear-gradient(135deg, #c9ccd0, #f7f8f8, #9fa4aa, #eef0f1)";

  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center", background: "#e8e8e5" }}>
        <div
          style={{
            width: 900,
            height: 567,
            borderRadius: 33,
            background: `linear-gradient(101deg, ${m1}, ${m2} 26%, ${m3} 50%, ${m2} 74%, ${m1})`,
            boxShadow: "0 3px 6px rgba(18,20,24,0.16), 0 24px 48px -10px rgba(18,20,24,0.3)",
            color: ink,
            display: "flex",
            flexDirection: "column",
            justifyContent: "space-between",
            padding: "46px 58px 40px",
            position: "relative",
            fontFamily: "Sans",
            textShadow: cut,
          }}
        >
          {c.finish === "holo" && (
            <div
              style={{
                position: "absolute",
                inset: 0,
                borderRadius: 33,
                background: "linear-gradient(118deg, #ffd6e0, #d2ecff 25%, #e3d7ff 50%, #d3f7e6 75%, #fff0cf)",
                opacity: 0.35,
                display: "flex",
              }}
            />
          )}
          <div style={{ display: "flex", justifyContent: "space-between", ...corner }}>
            <span>DEPLOYERSHIP</span>
            <span>{c.corner.toUpperCase()}</span>
          </div>

          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <div style={{ display: "flex", flexDirection: "column", maxWidth: 460 }}>
              <span style={{ fontFamily: "Serif", fontSize: 58, lineHeight: 1 }}>{c.name}</span>
              <span style={{ fontSize: 19, marginTop: 12 }}>{c.maker}</span>
              <span style={{ fontSize: 17, marginTop: 6, opacity: 0.85 }}>{c.line}</span>
            </div>
            <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-end", maxWidth: 320 }}>
              <span style={{ fontFamily: "Serif", fontWeight: 600, fontSize: 72, lineHeight: 0.9 }}>{c.amount}</span>
              <span style={{ fontSize: 17, marginTop: 14, textAlign: "right" }}>{c.label}</span>
            </div>
          </div>

          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end" }}>
            <div style={{ display: "flex", gap: 34 }}>
              {c.stats.map((s) => (
                <div key={s.label} style={{ display: "flex", flexDirection: "column" }}>
                  <span style={{ fontFamily: "Serif", fontWeight: 600, fontSize: 30 }}>{s.value}</span>
                  <span style={{ fontSize: 14, marginTop: 4, opacity: 0.85 }}>{s.label}</span>
                </div>
              ))}
            </div>
            <div
              style={{
                width: 112,
                height: 112,
                borderRadius: 56,
                background: seal,
                border: "1.5px solid rgba(0,0,0,0.18)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                textAlign: "center",
                padding: 10,
                fontFamily: "Mono",
                fontSize: 12,
                lineHeight: 1.3,
                letterSpacing: 1.2,
                color: "rgba(0,0,0,0.6)",
                textShadow: "none",
              }}
            >
              {c.seal.toUpperCase()}
            </div>
          </div>

          <div style={{ display: "flex", justifyContent: "space-between", ...corner }}>
            <span>{c.foot[0].toUpperCase()}</span>
            <span>{c.foot[1].toUpperCase()}</span>
          </div>
        </div>
      </div>
    ),
    {
      ...OG_SIZE,
      fonts: [
        { name: "Serif", data: serif, weight: 500 },
        { name: "Serif", data: serifBold, weight: 600 },
        { name: "Sans", data: sans, weight: 500 },
        { name: "Mono", data: mono, weight: 500 },
      ],
    },
  );
}
