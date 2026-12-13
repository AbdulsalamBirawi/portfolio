"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import gsap from "gsap";
import { SpeakerHigh, SpeakerSlash } from "@phosphor-icons/react";
import { sound } from "@/lib/sound";
import { space } from "@/lib/space";
import { cn } from "@/lib/utils";

const SEEN_KEY = "launch-seen";
const noopSubscribe = () => () => {};

/* ------------------------------------------------------------ Launch gate */

/**
 * Full-screen "press to launch" gate. The page renders underneath it (so it
 * stays crawlable and works without JS: a <noscript> rule hides the gate).
 * Pressing the planet runs a short countdown, a warp-speed burst, and lifts
 * the gate. Returning visitors in the same tab skip straight in.
 */
export function LaunchGate() {
  const root = useRef<HTMLDivElement>(null);
  const [count, setCount] = useState<number | null>(null);
  const [closed, setGone] = useState(false);
  const launching = useRef(false);
  // Already launched in this tab: skip the gate. Read through an external
  // store so the server render (gate shown) and the client agree on hydration.
  const seen = useSyncExternalStore(
    noopSubscribe,
    () => !!sessionStorage.getItem(SEEN_KEY) && !launching.current,
    () => false,
  );
  const gone = closed || seen;

  useEffect(() => {
    if (gone) return;
    const html = document.documentElement;
    html.style.overflow = "hidden";
    return () => {
      html.style.overflow = "";
    };
  }, [gone]);

  const launch = (withSound: boolean) => {
    if (launching.current) return;
    launching.current = true;
    if (withSound) sound.set(true);
    sessionStorage.setItem(SEEN_KEY, "1");

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const finish = () => {
      document.documentElement.style.overflow = "";
      setGone(true);
    };
    if (reduced) return finish();

    const el = root.current!;
    const tl = gsap.timeline({ onComplete: finish });
    [3, 2, 1].forEach((n, i) => {
      tl.call(
        () => {
          setCount(n);
          sound.count(i === 2);
        },
        [],
        i * 0.42,
      );
    });
    tl.call(() => sound.whoosh(1.3, 120, 3200), [], 1.25)
      .to(el.querySelectorAll("[data-gate-fade]"), { opacity: 0, duration: 0.3 }, 1.25)
      .to(el.querySelector("[data-planet]"), { scale: 26, duration: 1.1, ease: "expo.in" }, 1.3)
      .fromTo(
        el.querySelector("[data-warp]"),
        { opacity: 0, scale: 0.4 },
        { opacity: 1, scale: 2.4, duration: 1.1, ease: "power2.in" },
        1.3,
      )
      .to(el, { opacity: 0, duration: 0.45, ease: "power1.out" }, 2.2)
      .fromTo(
        "#top",
        { scale: 1.08, filter: "blur(12px)" },
        { scale: 1, filter: "blur(0px)", duration: 1.2, ease: "expo.out", clearProps: "all" },
        2.2,
      );
  };

  // Enter / Space anywhere launches; Escape skips quietly.
  useEffect(() => {
    if (gone) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") launch(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  if (gone) return null;

  return (
    <div
      ref={root}
      className="launch-gate fixed inset-0 z-[80] grid place-items-center overflow-hidden bg-[radial-gradient(120%_80%_at_50%_40%,#101a33_0%,#06070c_70%)]"
      role="dialog"
      aria-modal="true"
      aria-label="Intro"
    >
      <div className="starfield absolute inset-0 opacity-60" aria-hidden="true" />
      {/* Warp streaks, revealed during launch */}
      <div
        data-warp
        aria-hidden="true"
        className="warp pointer-events-none absolute left-1/2 top-1/2 h-[140vmax] w-[140vmax] -translate-x-1/2 -translate-y-1/2 opacity-0"
      />

      <div className="relative flex flex-col items-center text-center">
        <button
          type="button"
          onClick={() => launch(true)}
          autoFocus
          aria-label="Launch the portfolio with sound"
          className="group relative grid h-44 w-44 place-items-center rounded-full outline-none"
        >
          <span className="absolute inset-0 rounded-full border border-accent/30 [animation:gate-pulse_2.4s_ease-out_infinite]" />
          <span className="absolute inset-0 rounded-full border border-accent/20 [animation:gate-pulse_2.4s_ease-out_1.2s_infinite]" />
          <span
            aria-hidden="true"
            className="absolute inset-[-18px] rounded-full border border-dashed border-white/15 [animation:orbit-spin_18s_linear_infinite]"
          >
            <span className="absolute -top-1 left-1/2 h-2 w-2 -translate-x-1/2 rounded-full bg-accent-soft shadow-[0_0_12px_#60a5fa]" />
          </span>
          <span
            data-planet
            className="planet relative h-28 w-28 rounded-full transition-transform duration-500 group-hover:scale-110 group-focus-visible:scale-110"
          />
          {count !== null && (
            <span
              key={count}
              className="readout absolute inset-0 grid place-items-center text-5xl font-semibold text-white [animation:count-pop_0.42s_ease-out]"
            >
              {count}
            </span>
          )}
        </button>

        <p data-gate-fade className="eyebrow mt-12 text-secondary">
          Press the planet to launch
        </p>
        <p data-gate-fade className="mt-3 text-sm text-muted-foreground">
          Best with sound on <SpeakerHigh className="inline" size={14} aria-hidden="true" />
        </p>
        <button
          data-gate-fade
          type="button"
          onClick={() => launch(false)}
          className="mt-8 text-xs text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
        >
          Launch silently
        </button>
      </div>
    </div>
  );
}

/* ----------------------------------------------------------- Sound toggle */

export function SoundToggle({ className }: { className?: string }) {
  const on = useSyncExternalStore(
    sound.subscribe,
    () => sound.enabled,
    () => false,
  );
  return (
    <button
      type="button"
      onClick={() => {
        sound.toggle();
        sound.blip(1040);
      }}
      aria-pressed={on}
      aria-label={on ? "Turn sound off" : "Turn sound on"}
      data-cursor={on ? "Mute" : "Sound"}
      className={cn(
        "relative grid h-10 w-10 place-items-center rounded-full border border-border transition-colors hover:border-accent/60",
        className,
      )}
    >
      {on ? <SpeakerHigh size={16} aria-hidden="true" /> : <SpeakerSlash size={16} aria-hidden="true" />}
      {on && (
        <span className="absolute -right-0.5 -top-0.5 h-2 w-2 rounded-full bg-success shadow-[0_0_8px_#4ade80]" />
      )}
    </button>
  );
}

/* ------------------------------------------------------------- Cursor tag */

/**
 * A small name tag that trails the pointer, like a collaborator's cursor in a
 * design tool. It reads `data-cursor` from whatever is under the pointer and
 * swaps its label ("Flip", "Drag", "Open"…). Fine pointers only; the native
 * cursor is left alone.
 */
export function CursorTag() {
  const ref = useRef<HTMLDivElement>(null);
  const label = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    if (!window.matchMedia("(pointer: fine)").matches) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const el = ref.current!;
    const xTo = gsap.quickTo(el, "x", { duration: 0.35, ease: "power3" });
    const yTo = gsap.quickTo(el, "y", { duration: 0.35, ease: "power3" });
    let current = "";
    let domLabel: string | undefined;

    // DOM labels win; otherwise whatever 3D object is under the pointer.
    const render = () => {
      const text = domLabel ?? space.get().hover ?? "You";
      if (text !== current && label.current) {
        current = text;
        label.current.textContent = text;
        el.dataset.active = String(text !== "You");
      }
    };
    const unsub = space.subscribe(render);

    const move = (e: PointerEvent) => {
      xTo(e.clientX + 14);
      yTo(e.clientY + 16);
      el.style.opacity = "1";
      domLabel = (e.target as HTMLElement | null)?.closest<HTMLElement>("[data-cursor]")?.dataset.cursor;
      render();
    };
    const leave = () => (el.style.opacity = "0");
    window.addEventListener("pointermove", move, { passive: true });
    document.addEventListener("pointerleave", leave);
    return () => {
      unsub();
      window.removeEventListener("pointermove", move);
      document.removeEventListener("pointerleave", leave);
    };
  }, []);

  return (
    <div
      ref={ref}
      aria-hidden="true"
      className="cursor-tag pointer-events-none fixed left-0 top-0 z-[75] opacity-0 transition-opacity duration-300"
    >
      <span
        ref={label}
        className="block rounded-full rounded-tl-none bg-accent px-2.5 py-1 text-[0.7rem] font-semibold text-white shadow-lg transition-colors"
      >
        You
      </span>
    </div>
  );
}
