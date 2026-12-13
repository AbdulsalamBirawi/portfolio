"use client";

import { useSyncExternalStore } from "react";

/**
 * Tiny shared state between the DOM sections and the 3D scene. The page
 * decides what is selected; the scene reads it every frame (via `space.get()`)
 * and writes back when an object is clicked in 3D.
 */
export type SpaceState = {
  /** Selected mission (index into experience, oldest first). */
  mission: number;
  /** Selected credential star. */
  star: number;
  /** Hire section scroll progress, 0..1 (teams fleet -> solo lander). */
  hire: number;
  /** Bumped on every transmission (contact hover) so Earth can pulse. */
  pulse: number;
  /** Label shown next to the cursor while hovering a 3D object. */
  hover: string | null;
};

let state: SpaceState = { mission: 4, star: 0, hire: 0, pulse: 0, hover: null };
const listeners = new Set<() => void>();

export const space = {
  get: () => state,
  set(patch: Partial<SpaceState>) {
    let changed = false;
    for (const k in patch) {
      const key = k as keyof SpaceState;
      if (state[key] !== patch[key]) changed = true;
    }
    if (!changed) return;
    state = { ...state, ...patch };
    listeners.forEach((l) => l());
  },
  subscribe(l: () => void) {
    listeners.add(l);
    return () => {
      listeners.delete(l);
    };
  },
};

export function useSpace<T>(select: (s: SpaceState) => T): T {
  return useSyncExternalStore(
    space.subscribe,
    () => select(state),
    () => select(state),
  );
}

/**
 * The scene listens to pointer events on the whole page, so a click on a DOM
 * control that happens to sit over a planet must not also count in 3D.
 */
export function isUiTarget(e: { nativeEvent?: Event }) {
  const t = e.nativeEvent?.target as Element | null;
  return !!t?.closest?.("a, button, input, textarea, select, label, [data-ui]");
}
