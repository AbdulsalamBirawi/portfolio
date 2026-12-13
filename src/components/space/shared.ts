"use client";

import { useEffect, useRef } from "react";
import type { ThreeEvent } from "@react-three/fiber";
import { isUiTarget, space } from "@/lib/space";
import { sound } from "@/lib/sound";

/**
 * One stop per page section, in page order. The camera flies from stop to
 * stop as the section reaches the middle of the viewport.
 *  side: where the object sits on wide screens (1 = right, -1 = left, 0 = centre)
 *  dist: how far the camera hangs back from the object
 */
export const STOPS = [
  { id: "top", side: 1, dist: 23, y: 0 },
  { id: "about", side: 1, dist: 24, y: 0 },
  { id: "missions", side: -1, dist: 40, y: 2 },
  { id: "hire", side: 0, dist: 28, y: 2 },
  { id: "stack", side: 0, dist: 18, y: 0 },
  { id: "credentials", side: -1, dist: 30, y: 0 },
  { id: "contact", side: 1, dist: 30, y: 0 },
] as const;

export type StopId = (typeof STOPS)[number]["id"];
export const GAP = 70;
export const stopZ = (id: StopId) => -STOPS.findIndex((s) => s.id === id) * GAP;

/**
 * Drag-to-spin with inertia, for mouse and pen only, so a finger scrolling
 * the page on a phone never grabs a planet by accident.
 * Read `spin.current` in useFrame: { x, y } angular velocity (rad / frame).
 */
export function useDragSpin(onGrab?: () => void) {
  const spin = useRef({ x: 0, y: 0, dragging: false });
  const last = useRef({ x: 0, y: 0 });

  useEffect(() => {
    const move = (e: PointerEvent) => {
      if (!spin.current.dragging) return;
      spin.current.y = (e.clientX - last.current.x) * 0.006;
      spin.current.x = (e.clientY - last.current.y) * 0.004;
      last.current = { x: e.clientX, y: e.clientY };
    };
    const up = () => {
      if (!spin.current.dragging) return;
      spin.current.dragging = false;
      document.documentElement.classList.remove("grabbing");
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    return () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
    };
  }, []);

  const onPointerDown = (e: ThreeEvent<PointerEvent>) => {
    if (e.pointerType === "touch" || isUiTarget(e)) return;
    e.stopPropagation();
    spin.current.dragging = true;
    last.current = { x: e.clientX, y: e.clientY };
    document.documentElement.classList.add("grabbing");
    onGrab?.();
  };

  return { spin, onPointerDown };
}

/** Apply drag inertia to an object's rotation; call inside useFrame. */
export function applySpin(
  obj: { rotation: { x: number; y: number }; userData: Record<string, unknown> },
  spin: { x: number; y: number; dragging: boolean },
  auto = 0.002,
  tiltLimit = 0.6,
) {
  // Remember the authored tilt, and settle back to it after a drag.
  const base = (obj.userData.baseX ??= obj.rotation.x) as number;
  obj.rotation.y += spin.y + auto;
  obj.rotation.x = Math.max(base - tiltLimit, Math.min(base + tiltLimit, obj.rotation.x + spin.x));
  if (!spin.dragging) {
    spin.x *= 0.94;
    spin.y *= 0.94;
    obj.rotation.x += (base - obj.rotation.x) * 0.015;
  }
}

/** Hover props: cursor label, pointer cursor, and a radio tick on enter. */
export function hoverProps(label: string, onChange?: (on: boolean) => void) {
  return {
    onPointerOver: (e: ThreeEvent<PointerEvent>) => {
      if (isUiTarget(e)) return;
      e.stopPropagation();
      space.set({ hover: label });
      document.documentElement.classList.add("hovering-3d");
      sound.tick();
      onChange?.(true);
    },
    onPointerOut: () => {
      if (space.get().hover === label) space.set({ hover: null });
      document.documentElement.classList.remove("hovering-3d");
      onChange?.(false);
    },
  };
}
