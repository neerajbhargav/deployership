"use client";

import { useEffect, useId, useMemo, useRef, useState, type CSSProperties } from "react";
import { TIER_NAME } from "@/lib/evidence";
import { material } from "@/lib/seed";
import "./card.css";

export type Tier = "common" | "foil" | "holo" | "gold" | "secret" | "unminted";
export { TIER_NAME };

export type Receipt = { what: string; value: string; source: string; url?: string; field: string; fetched: string };

export type CardData = {
  slug: string;
  name: string;
  maker?: string;
  line: string;
  figure: { amount: string; currency: boolean; label: string; note?: string };
  stats: { value: string; label: string }[];
  pipeline?: { label: string; count: number }[];
  /** Short facts above the pipeline. A null value is a hidden title, drawn as a redaction bar. */
  facts?: { label: string; value: string | null; note?: string }[];
  stamp?: string;
  /** Who stands behind the numbers, e.g. "Self-reported". Replaces the serial; verified cards leave it out. */
  provenance?: string;
  /** Text around the seal, for cards with no earned tier. Default: the tier name and "Verified" (or "Not yet shipped"). */
  seal?: string;
  fetched: string;
  method?: string;
  receipts: Receipt[];
  claimUrl?: string;
};


const svgUrl = (svg: string) => `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;

// Brushed metal: noise stretched along one axis. Matte stock: fine isotropic fibre.
function grainSvg(seed: number, brush: number, matte: boolean) {
  const freq = matte ? "0.6 0.6" : "0.0022 0.9";
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 252" preserveAspectRatio="none"><filter id="g" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency="${freq}" numOctaves="${matte ? 3 : 2}" seed="${seed}" stitchTiles="stitch"/><feColorMatrix type="saturate" values="0"/></filter><rect x="-60" y="-60" width="520" height="372" filter="url(#g)" transform="rotate(${brush.toFixed(2)} 200 126)"/></svg>`;
}

const layer = (i: number, step: number) => `rotate(${(i * step).toFixed(3)}) scale(${(1 - i * 0.03).toFixed(3)})`;

function rosetteSvg(path: string, turns: number, step: number, stroke: string) {
  const uses = Array.from({ length: turns }, (_, i) => `<use href="#p" transform="${layer(i, step)}"/>`).join("");
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-52 -52 104 104"><g fill="none" stroke="${stroke}" stroke-width=".32"><path id="p" d="${path}"/>${uses}</g></svg>`;
}

/** Ask iOS for motion access. Renders nothing where the browser needs no permission. */
export function MotionPermission() {
  const [needed, setNeeded] = useState(false);
  useEffect(() => {
    const D = globalThis.DeviceOrientationEvent as unknown as { requestPermission?: () => Promise<string> } | undefined;
    setNeeded(typeof D?.requestPermission === "function" && matchMedia("(pointer: coarse)").matches);
  }, []);
  if (!needed) return null;
  return (
    <button
      type="button"
      className="dc-button"
      onClick={async () => {
        const D = DeviceOrientationEvent as unknown as { requestPermission: () => Promise<string> };
        if ((await D.requestPermission().catch(() => "denied")) === "granted") setNeeded(false);
      }}
    >
      Tilt with your phone
    </button>
  );
}

export default function Card({ data, tier, className }: { data: CardData; tier: Tier; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [flipped, setFlipped] = useState(false);
  const uid = useId().replace(/[^\w-]/g, "");
  const m = useMemo(() => material(data.slug), [data.slug]);
  const matte = tier === "unminted";

  const style = {
    "--grain": svgUrl(grainSvg(m.grain % 1000, m.brush, matte)),
    "--light": `${(m.light * 100).toFixed(1)}%`,
    "--hue": `${m.hue.toFixed(2)}deg`,
    ...(tier === "secret" ? { "--rosette-mask": svgUrl(rosetteSvg(m.rosette, m.turns, m.step, "#fff")) } : {}),
  } as CSSProperties;

  // Pointer and gyroscope tilt. Writes --x, --y (0..1, light position) and --a (0..1, how live the light is).
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const still = matchMedia("(prefers-reduced-motion: reduce)");
    let frame = 0;
    let base: { beta: number; gamma: number } | null = null;
    const clamp = (v: number) => Math.min(1, Math.max(0, v));
    const set = (x: number, y: number) => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        el.style.setProperty("--x", clamp(x).toFixed(4));
        el.style.setProperty("--y", clamp(y).toFixed(4));
        el.style.setProperty("--a", "1");
      });
    };
    const rest = () => {
      cancelAnimationFrame(frame);
      delete el.dataset.live;
      for (const p of ["--x", "--y", "--a"]) el.style.removeProperty(p);
    };
    const onMove = (e: PointerEvent) => {
      if (still.matches) return;
      const r = el.getBoundingClientRect();
      el.dataset.live = "";
      set((e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height);
    };
    const onOrient = (e: DeviceOrientationEvent) => {
      if (still.matches || e.beta == null || e.gamma == null) return;
      base ??= { beta: e.beta, gamma: e.gamma };
      el.dataset.live = "";
      set(0.5 + (e.gamma - base.gamma) / 50, 0.5 + (e.beta - base.beta) / 50);
    };
    el.addEventListener("pointermove", onMove);
    el.addEventListener("pointerleave", rest);
    el.addEventListener("pointercancel", rest);
    window.addEventListener("deviceorientation", onOrient);
    return () => {
      cancelAnimationFrame(frame);
      el.removeEventListener("pointermove", onMove);
      el.removeEventListener("pointerleave", rest);
      el.removeEventListener("pointercancel", rest);
      window.removeEventListener("deviceorientation", onOrient);
    };
  }, []);

  const { figure } = data;

  return (
    <figure className={`dc-wrap ${className ?? ""}`}>
      <div ref={ref} className="dc" data-tier={tier} style={style} onClick={() => setFlipped((f) => !f)}>
        <div className="dc-tilt">
          <div className="dc-flip" data-flipped={flipped || undefined}>
            <section className={`dc-face dc-front ${data.facts ? "has-facts" : ""}`} aria-hidden={flipped} aria-label={`${data.name} card`}>
              <div className="dc-material" />
              {!matte && (
                <svg className="dc-rosette" viewBox="-52 -52 104 104" aria-hidden>
                  <defs>
                    <path id={`r${uid}`} d={m.rosette} vectorEffect="non-scaling-stroke" />
                  </defs>
                  {Array.from({ length: m.turns }, (_, i) => (
                    <use key={i} href={`#r${uid}`} transform={layer(i, m.step)} />
                  ))}
                </svg>
              )}
              {tier === "secret" && <div className="dc-holo" />}
              <div className="dc-frame" aria-hidden />

              <div className="dc-corner dc-tl">Deployership</div>
              <div className="dc-corner dc-tr">{data.provenance ?? `No. ${matte ? "____ ____" : m.serial}`}</div>

              <div className="dc-id">
                <div className="dc-medal" aria-hidden>
                  <span>{data.name[0]}</span>
                </div>
                <div className="dc-names">
                  <h3 className="dc-name dc-cut">{data.name}</h3>
                  {data.maker && <p className="dc-maker dc-cut">{data.maker}</p>}
                  <p className="dc-line dc-cut">{data.line}</p>
                </div>
              </div>

              <div className="dc-figure">
                <div className={`dc-amount dc-cut ${figure.currency ? "is-money" : ""}`}>{figure.amount}</div>
                <div className="dc-flabel dc-cut">{figure.label}</div>
                {figure.note && <div className="dc-fnote dc-cut">{figure.note}</div>}
              </div>

              {data.facts && (
                <dl className="dc-facts">
                  {data.facts.map((f) => (
                    <div key={f.label}>
                      <dt className="dc-cut">{f.label}</dt>
                      <dd className="dc-cut">{f.value ?? <span className="dc-redact" aria-label="Title hidden" />}</dd>
                      {f.note && <dd className="dc-fnote-sm dc-cut">{f.note}</dd>}
                    </div>
                  ))}
                </dl>
              )}

              {data.pipeline ? (
                <div className="dc-pipeline">
                  <div className="dc-bar" role="img" aria-label={data.pipeline.map((p) => `${p.label} ${p.count}`).join(", ")}>
                    {data.pipeline.map((p) => (
                      <span key={p.label} style={{ flexGrow: p.count }} />
                    ))}
                  </div>
                  <ul className="dc-legend" aria-hidden>
                    {data.pipeline.map((p) => (
                      <li key={p.label} className="dc-cut">
                        <b>{p.count}</b> {p.label}
                      </li>
                    ))}
                  </ul>
                </div>
              ) : (
                <dl className="dc-stats">
                  {data.stats.map((s) => (
                    <div key={s.label}>
                      <dt className="dc-cut">{s.label}</dt>
                      <dd className="dc-cut">{s.value}</dd>
                    </div>
                  ))}
                </dl>
              )}

              <div className="dc-corner dc-bl">
                {data.slug} {data.fetched}
              </div>
              {data.stamp && <div className="dc-corner dc-br">{data.stamp}</div>}

              <div className="dc-seal" aria-label={data.seal ?? `Tier: ${TIER_NAME[tier]}`}>
                <svg viewBox="-50 -50 100 100" aria-hidden>
                  <defs>
                    <path id={`s${uid}`} d="M0,-36 a36,36 0 1,1 0,72 a36,36 0 1,1 0,-72" />
                  </defs>
                  <circle r="46" className="dc-seal-rim" />
                  <circle r="27" className="dc-seal-rim" />
                  <text className="dc-seal-text">
                    <textPath href={`#s${uid}`} startOffset="0" textLength="222">
                      {`${data.seal ?? `${TIER_NAME[tier]} · ${matte ? "Not yet shipped" : "Verified"}`} · `.toUpperCase()}
                    </textPath>
                  </text>
                  <text className="dc-seal-mark" y="9">
                    D
                  </text>
                </svg>
              </div>

              <div className="dc-sheen" />
              <div className="dc-glare" />
            </section>

            <section className="dc-face dc-back" aria-hidden={!flipped} aria-label={`${data.name} receipts`}>
              <div className="dc-material" />
              <div className="dc-backbody">
                <header className="dc-backhead">
                  <span>Receipts</span>
                  <span>{data.provenance ?? `No. ${matte ? "____ ____" : m.serial}`}</span>
                </header>
                <ol className="dc-receipts">
                  {data.receipts.map((r) => (
                    <li key={r.what}>
                      <span className="dc-rwhat">{r.what}</span>
                      <span className="dc-rval">{r.value}</span>
                      <span className="dc-rsrc">
                        {r.source} · {r.field} · {r.fetched}
                      </span>
                    </li>
                  ))}
                </ol>
                {data.method && <p className="dc-method">{data.method}</p>}
                {data.claimUrl && (
                  <a className="dc-claim" href={data.claimUrl} target="_blank" rel="noreferrer" onClick={(e) => e.stopPropagation()} tabIndex={flipped ? 0 : -1}>
                    Builder? Claim or remove this card
                  </a>
                )}
              </div>
              <div className="dc-sheen" />
            </section>
          </div>
        </div>
      </div>
      <button type="button" className="dc-button" aria-pressed={flipped} onClick={() => setFlipped((f) => !f)}>
        {flipped ? "Show front" : "Show receipts"}
      </button>
    </figure>
  );
}
