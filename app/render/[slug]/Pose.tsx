"use client";

import { useEffect } from "react";

const TILT = 24; // degrees for the full 0..1 pose range; matches --tilt on the render page

// Writes the card's pose and light (--x, --y, --a) straight to its element, the way pointer tilt does.
function pose(rotY: number, rotX: number) {
  const el = document.querySelector<HTMLElement>(".dc");
  if (!el) return;
  el.style.setProperty("--x", String(0.5 - rotY / TILT));
  el.style.setProperty("--y", String(0.5 + rotX / TILT));
  el.style.setProperty("--a", "1");
}

declare global {
  interface Window {
    __setTime?: (ms: number, periodMs?: number) => Promise<void>;
  }
}

export default function Pose() {
  useEffect(() => {
    const angle = new URLSearchParams(location.search).get("angle")?.split(",").map(Number);
    if (angle?.length === 2 && angle.every(Number.isFinite)) pose(angle[0], angle[1]);
    // A figure-8 of ±12° rotateY and ±8° rotateX. Periodic, so the frame at periodMs is the frame at 0 and the loop is seamless.
    window.__setTime = (ms, periodMs = 6000) => {
      const t = (2 * Math.PI * ms) / periodMs;
      pose(12 * Math.sin(t), 8 * Math.sin(2 * t));
      return new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(() => done())));
    };
    document.fonts.ready.then(() => (document.documentElement.dataset.ready = ""));
  }, []);
  return null;
}
