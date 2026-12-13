"use client";

import { useRef } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";
import { stack } from "@/content/cv";
import { sound } from "@/lib/sound";

gsap.registerPlugin(ScrollTrigger, useGSAP);

const pick = (label: string, n: number) => stack.find((g) => g.label === label)!.items.slice(0, n);
// Pyramid: 1 · 2 · 3 · 4 · 5 (top to bottom), drawn from every group on the CV.
const ALL = [
  ...pick("Frontend", 3),
  "Node.js",
  ...pick("Frontend", 5).slice(3),
  ...pick("Databases", 3),
  "Express",
  "Jest",
  "Cypress",
  "Docker",
  "GitLab CI",
  "Vercel",
];
const ROWS = [ALL.slice(0, 1), ALL.slice(1, 3), ALL.slice(3, 6), ALL.slice(6, 10), ALL.slice(10, 15)];

/**
 * A launch tower built from the tech stack. Modules drop in from above, bottom
 * row first, as the footer scrolls into view. Tap a module to give it a nudge.
 */
export function StackTower() {
  const root = useRef<HTMLDivElement>(null);

  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add("(prefers-reduced-motion: no-preference)", () => {
        const rows = gsap.utils.toArray<HTMLElement>("[data-row]").reverse();
        const tl = gsap.timeline({
          scrollTrigger: { trigger: root.current, start: "top 95%", end: "bottom 85%", scrub: 0.6 },
        });
        rows.forEach((row, r) => {
          tl.fromTo(
            row.children,
            { y: -380, rotation: () => gsap.utils.random(-50, 50), opacity: 0 },
            { y: 0, rotation: 0, opacity: 1, stagger: 0.08, duration: 0.5, ease: "bounce.out" },
            r * 0.35,
          );
        });
        tl.fromTo("[data-tower-cap]", { opacity: 0, scale: 0.6 }, { opacity: 1, scale: 1, duration: 0.3 });
      });
      return () => mm.revert();
    },
    { scope: root },
  );

  const nudge = (e: React.MouseEvent<HTMLButtonElement>, i: number) => {
    sound.blip(500 + i * 70, 0.09);
    gsap.fromTo(
      e.currentTarget,
      { y: 0, rotation: 0 },
      { y: -14, rotation: gsap.utils.random(-6, 6), duration: 0.18, yoyo: true, repeat: 1, ease: "power2.out" },
    );
  };

  let n = 0;
  return (
    <div ref={root} className="relative mx-auto flex w-fit flex-col items-center gap-2 pb-4 pt-10" aria-label="Tech stack">
      <p data-tower-cap className="eyebrow mb-4 text-accent-soft">Stack assembled · ready for launch</p>
      {ROWS.map((row, r) => (
        <ul key={r} data-row className="flex gap-1.5 sm:gap-2">
          {row.map((name) => {
            const i = n++;
            return (
              <li key={name}>
                <button
                  type="button"
                  onClick={(e) => nudge(e, i)}
                  data-cursor="Nudge"
                  className={
                    i < 6
                      ? "stack-module stack-module--core h-14 w-[4.1rem] rounded-lg text-[0.68rem] font-semibold sm:h-16 sm:w-28 sm:text-xs"
                      : "stack-module h-14 w-[4.1rem] rounded-lg text-[0.68rem] font-semibold sm:h-16 sm:w-28 sm:text-xs"
                  }
                >
                  {name}
                </button>
              </li>
            );
          })}
        </ul>
      ))}
      <span className="mt-1 h-2 w-[110%] rounded-full bg-[radial-gradient(closest-side,rgba(96,165,250,.45),transparent)]" aria-hidden="true" />
    </div>
  );
}
