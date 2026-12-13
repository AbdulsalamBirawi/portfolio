"use client";

import { useEffect, useRef } from "react";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import { ArrowLeft, ArrowRight, ArrowUpRight, CursorClick } from "@phosphor-icons/react";
import { experience, profile } from "@/content/cv";
import { space, useSpace } from "@/lib/space";
import { sound } from "@/lib/sound";
import { cn } from "@/lib/utils";

gsap.registerPlugin(useGSAP);

/* Oldest job on the innermost orbit, matching the 3D solar system. */
const JOBS = [...experience].reverse();
const TOTAL = JOBS.length + 1;

function select(i: number) {
  const next = (i + TOTAL) % TOTAL;
  if (next === space.get().mission) return;
  space.set({ mission: next });
  sound.lock(next);
}

/**
 * Flight history. The solar system itself lives in the 3D scene, to the left
 * of this read-out: click a world there, or use the controls here, and both
 * stay in step through the shared space store.
 */
export function Missions() {
  const root = useRef<HTMLElement>(null);
  const active = useSpace((s) => s.mission);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!root.current?.contains(document.activeElement)) return;
      if (e.key === "ArrowRight") select(space.get().mission + 1);
      if (e.key === "ArrowLeft") select(space.get().mission - 1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  /* Mission log re-types itself on every change. */
  useGSAP(
    () => {
      if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
      gsap.fromTo("[data-log] > *", { opacity: 0, x: 24 }, { opacity: 1, x: 0, stagger: 0.05, duration: 0.5, ease: "power3.out" });
      gsap.fromTo("[data-scanline]", { scaleY: 0 }, { scaleY: 1, duration: 0.6, ease: "power2.out" });
    },
    { scope: root, dependencies: [active], revertOnUpdate: true },
  );

  const job = active < JOBS.length ? JOBS[active] : null;

  return (
    <section id="missions" ref={root} className="relative scroll-mt-16 py-24 sm:py-32">
      <div className="mx-auto grid w-full max-w-[var(--shell)] gap-8 px-5 sm:px-8 lg:min-h-[82vh] lg:grid-cols-[1.1fr_1fr] lg:items-center">
        {/* The 3D system shows through here */}
        <div className="flex h-[52vh] flex-col justify-between lg:h-full">
          <header>
            <p className="eyebrow" data-reveal>Station 02 · flight history</p>
            <h2 className="h-section mt-4 max-w-md text-[clamp(2.2rem,5vw,3.6rem)]" data-split="lines">
              Five worlds, <em className="accent-type font-normal text-accent-soft">one system.</em>
            </h2>
          </header>
          <p className="readout flex items-center gap-2 text-[0.68rem] uppercase tracking-[0.22em] text-muted-foreground">
            <CursorClick size={14} aria-hidden="true" /> Click a world · drag the sun to tilt
          </p>
        </div>

        {/* Mission log */}
        <div className="relative rounded-2xl border-l border-white/10 bg-background/55 p-6 backdrop-blur-md sm:p-8" aria-live="polite">
          <span data-scanline className="absolute -left-px top-0 h-full w-px origin-top bg-accent-soft" aria-hidden="true" />
          {job ? (
            <div data-log key={active}>
              <p className="readout text-[0.65rem] uppercase tracking-[0.25em] text-accent-soft">
                Mission 0{active + 1} · {job.location} · {job.period}
              </p>
              <h3 className="accent-type mt-3 text-[clamp(2rem,4vw,2.9rem)] leading-[1.02]">{job.company.replace(", T2", "")}</h3>
              <p className="mt-1 text-sm font-medium text-accent-soft">{job.role}</p>
              <ul className="mt-6 grid gap-4">
                {job.bullets.map((b) => (
                  <li key={b.title}>
                    <h4 className="text-sm font-semibold text-foreground">{b.title}</h4>
                    <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{b.body}</p>
                  </li>
                ))}
              </ul>
            </div>
          ) : (
            <div data-log key="yours">
              <p className="readout text-[0.65rem] uppercase tracking-[0.25em] text-accent-soft">Uncharted orbit · signal open</p>
              <h3 className="accent-type mt-3 text-[clamp(2rem,4vw,2.9rem)] leading-[1.02]">
                This orbit is <em>still empty.</em>
              </h3>
              <p className="mt-4 max-w-sm text-muted-foreground">
                The next world in this system could be your product. Tell me where you&apos;re headed.
              </p>
              <a
                href={`mailto:${profile.email}`}
                data-cursor="Say hi"
                className="mt-7 inline-flex min-h-11 items-center gap-2 rounded-full bg-accent px-6 text-sm font-semibold text-white transition hover:bg-accent-soft"
              >
                Start a mission <ArrowUpRight size={14} aria-hidden="true" />
              </a>
            </div>
          )}

          {/* Controls */}
          <div className="mt-8 flex items-center gap-3 border-t border-white/10 pt-6">
            <button
              type="button"
              onClick={() => select(active - 1)}
              aria-label="Previous mission"
              className="grid h-10 w-10 shrink-0 place-items-center rounded-full border border-white/15 transition hover:border-accent"
            >
              <ArrowLeft size={14} aria-hidden="true" />
            </button>
            <ol className="flex flex-1 flex-wrap items-center justify-center gap-1.5">
              {Array.from({ length: TOTAL }, (_, i) => (
                <li key={i}>
                  <button
                    type="button"
                    onClick={() => select(i)}
                    aria-label={i < JOBS.length ? `${JOBS[i].company}, from ${JOBS[i].start}` : "Your mission"}
                    aria-pressed={i === active}
                    className={cn(
                      "readout rounded-full border px-2.5 py-1 text-[0.68rem] transition",
                      i === active
                        ? "border-accent-soft text-foreground"
                        : "border-white/10 text-muted-foreground hover:border-white/30 hover:text-foreground",
                    )}
                  >
                    {i < JOBS.length ? JOBS[i].start : "Next"}
                  </button>
                </li>
              ))}
            </ol>
            <button
              type="button"
              onClick={() => select(active + 1)}
              aria-label="Next mission"
              className="grid h-10 w-10 shrink-0 place-items-center rounded-full border border-white/15 transition hover:border-accent"
            >
              <ArrowRight size={14} aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
