// A card face-on and still, or its sealed back: for shelves, lists and the Series grid, where 197 live 3D cards would be too heavy.
// No hooks, so it renders on the server and inside client lists alike.
import type { CSSProperties } from "react";
import type { Tier } from "@/components/Card";
import { material } from "@/lib/seed";
import "./thumb.css";

type Props = {
  tier: Tier | "sealed";
  seed: string; // the card slug: same light band as its full card
  name: string; // on a sealed back: the serial number
  maker?: string;
  amount?: string;
  label?: string;
  corner?: string; // top right, e.g. "#001 · Series 1"
  stamp?: string; // bottom left, e.g. "First Edition"
  swatch?: boolean; // the initial only
};

// A rosette path is about 20 KB: a page draws it once and every sealed back with that seed reuses it.
const rosetteId = (seed: string) => `rosette-${material(seed).hash.slice(0, 10)}`;
export function RosetteDef({ seed }: { seed: string }) {
  return (
    <svg width="0" height="0" className="absolute" aria-hidden>
      <path id={rosetteId(seed)} d={material(seed).rosette} />
    </svg>
  );
}

export default function Thumb({ tier, seed, name, maker, amount, label, corner, stamp, swatch }: Props) {
  const m = material(seed);
  const style = { "--light": `${(m.light * 100).toFixed(1)}%` } as CSSProperties;
  if (swatch)
    return (
      <div className="dt dt-swatch" data-tier={tier} style={style} aria-hidden>
        <div className="dt-face">
          <span className="dt-initial dt-cut">{name[0]}</span>
        </div>
      </div>
    );
  if (tier === "sealed")
    return (
      <div className="dt" data-tier="sealed" style={style}>
        <div className="dt-face dt-sealed">
          <svg className="dt-rosette" viewBox="-52 -52 104 104" aria-hidden>
            {Array.from({ length: m.turns }, (_, i) => (
              <use key={i} href={`#${rosetteId(seed)}`} transform={`rotate(${(i * m.step).toFixed(3)}) scale(${(1 - i * 0.03).toFixed(3)})`} />
            ))}
          </svg>
          <span className="dt-numeral dt-cut">{name}</span>
        </div>
      </div>
    );
  return (
    <div className="dt" data-tier={tier} style={style}>
      <div className="dt-face">
        <div className="dt-top dt-cut">
          <span>Deployership</span>
          {corner && <span>{corner}</span>}
        </div>
        <div className="dt-id">
          <span className="dt-name dt-cut">{name}</span>
          {maker && <span className="dt-maker dt-cut">{maker}</span>}
        </div>
        <div className="dt-figure">
          {amount && <span className="dt-amount dt-cut">{amount}</span>}
          {label && <span className="dt-label dt-cut">{label}</span>}
          {stamp && <span className="dt-stamp dt-cut">{stamp}</span>}
        </div>
        <span className="dt-seal" aria-hidden>
          D
        </span>
      </div>
    </div>
  );
}
