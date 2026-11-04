// The site's link preview: an unminted idea card behind a minted metal one. Pages with their own image replace it.
import { ImageResponse } from "next/og";
import { readFile } from "node:fs/promises";
import { join } from "node:path";

export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const alt = "Deployership: every card is earned";

const font = (file: string) => readFile(join(process.cwd(), "assets/fonts", file));
const CUT = "0 1px 0 rgba(255,255,255,0.5), 0 -1px 0 rgba(0,0,0,0.2)";

function Stock({ metal, top, left, label }: { metal: [string, string, string, string]; top: number; left: number; label: string }) {
  const [m1, m2, m3, ink] = metal;
  return (
    <div
      style={{
        position: "absolute",
        top,
        left,
        width: 440,
        height: 277,
        borderRadius: 16,
        background: `linear-gradient(101deg, ${m1} 0%, ${m2} 26%, ${m3} 50%, ${m2} 74%, ${m1} 100%)`,
        boxShadow: "0 2px 4px rgba(18,20,24,0.14), 0 22px 44px -12px rgba(18,20,24,0.34), inset 0 2px 2px rgba(255,255,255,0.4)",
        display: "flex",
        color: ink,
      }}
    >
      <div style={{ position: "absolute", top: 12, left: 12, right: 12, bottom: 12, borderRadius: 9, border: "1px solid rgba(0,0,0,0.12)", display: "flex" }} />
      <span style={{ position: "absolute", top: 30, left: 34, fontFamily: "Mono", fontSize: 12, letterSpacing: 2.2, textShadow: CUT }}>DEPLOYERSHIP</span>
      <span style={{ position: "absolute", top: 30, right: 34, fontFamily: "Mono", fontSize: 12, letterSpacing: 2.2, textShadow: CUT }}>{label}</span>
      <div style={{ position: "absolute", top: 104, left: 34, width: 170, height: 18, borderRadius: 4, background: "rgba(0,0,0,0.12)", display: "flex" }} />
      <div style={{ position: "absolute", top: 134, left: 34, width: 104, height: 12, borderRadius: 3, background: "rgba(0,0,0,0.09)", display: "flex" }} />
      <div
        style={{
          position: "absolute",
          right: 34,
          bottom: 34,
          width: 70,
          height: 70,
          borderRadius: 35,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          fontFamily: "Serif",
          fontSize: 28,
          color: "rgba(0,0,0,0.5)",
          ...(label === "UNMINTED"
            ? { border: "1.5px dashed rgba(0,0,0,0.18)" }
            : {
                background: "linear-gradient(135deg, #c9ccd0, #f7f8f8 18%, #9fa4aa 34%, #eef0f1 52%, #a8adb3 70%, #f4f5f6 86%, #c9ccd0)",
                boxShadow: "inset 0 2px 3px rgba(255,255,255,0.6), inset 0 -3px 5px rgba(0,0,0,0.25), 0 3px 7px rgba(0,0,0,0.22)",
              }),
        }}
      >
        D
      </div>
    </div>
  );
}

export default async function Image() {
  const [serif, sans, mono] = await Promise.all([
    font("bodoni-moda-latin-500-normal.woff"),
    font("zen-kaku-gothic-new-latin-400-normal.woff"),
    font("ibm-plex-mono-latin-500-normal.woff"),
  ]);
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", background: "#e8e8e5", color: "#1d1e20", position: "relative", fontFamily: "Sans" }}>
        <div style={{ display: "flex", flexDirection: "column", justifyContent: "center", padding: "0 0 0 84px", width: 600 }}>
          <span style={{ fontFamily: "Serif", fontSize: 30 }}>Deployership</span>
          <span style={{ fontFamily: "Serif", fontSize: 76, lineHeight: 1.02, marginTop: 36 }}>Every card is earned.</span>
          <span style={{ fontSize: 24, lineHeight: 1.45, marginTop: 26, color: "#5f6165", maxWidth: 470 }}>
            Cards for what you build. The finish and every number come from public evidence.
          </span>
        </div>
        <Stock metal={["#d2d0ca", "#d8d6d0", "#dedcd6", "#6f6c65"]} top={92} left={650} label="UNMINTED" />
        <Stock metal={["#9a9ea3", "#c6c9cc", "#f2f3f3", "#4a4e53"]} top={262} left={716} label="FOIL" />
      </div>
    ),
    {
      ...size,
      fonts: [
        { name: "Serif", data: serif, weight: 500 },
        { name: "Sans", data: sans, weight: 400 },
        { name: "Mono", data: mono, weight: 500 },
      ],
    },
  );
}
