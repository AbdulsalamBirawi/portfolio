"use client";

import { space } from "@/lib/space";
import { sound } from "@/lib/sound";

/** Send a signal ring out from Earth in the 3D scene, with a radio call. */
export function transmit() {
  space.set({ pulse: space.get().pulse + 1 });
  sound.transmit();
}
