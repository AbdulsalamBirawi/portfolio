"use client";

import dynamic from "next/dynamic";
import { useEffect, useSyncExternalStore } from "react";
import { space } from "@/lib/space";

const Scene = dynamic(() => import("./Scene"), { ssr: false });

const noop = () => () => {};
function webgl() {
  try {
    const c = document.createElement("canvas");
    return !!(c.getContext("webgl2") || c.getContext("webgl"));
  } catch {
    return false;
  }
}

/**
 * The 3D flight through space, fixed behind the page. Loaded only on the
 * client, and only when WebGL is available; otherwise the CSS star field
 * underneath stays as a quiet fallback.
 */
export function SpaceCanvas() {
  const ok = useSyncExternalStore(noop, webgl, () => false);

  // Scrolling moves objects out from under a still pointer without any
  // pointer event, so drop a stale 3D hover label as soon as the page moves.
  useEffect(() => {
    const clear = () => {
      if (!space.get().hover) return;
      space.set({ hover: null });
      document.documentElement.classList.remove("hovering-3d");
    };
    window.addEventListener("scroll", clear, { passive: true });
    return () => window.removeEventListener("scroll", clear);
  }, []);
  return (
    <div className="pointer-events-none fixed inset-0 z-0" aria-hidden="true">
      <div className="starfield absolute inset-0 opacity-60" />
      {ok && <Scene />}
    </div>
  );
}
