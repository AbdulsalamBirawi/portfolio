"use client";

import { useRef } from "react";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import { CursorClick } from "@phosphor-icons/react";
import { awards, education, languages, references, volunteering } from "@/content/cv";
import { sound } from "@/lib/sound";
import { space, useSpace } from "@/lib/space";
import { cn } from "@/lib/utils";

gsap.registerPlugin(useGSAP);

type Entry = { kind: string; title: string; body: React.ReactNode; star: string };

const ENTRIES: Entry[] = [
  {
    kind: "Education",
    title: education.degree,
    body: `${education.school} · ${education.period}`,
    star: "α",
  },
  ...awards.map((a, i) => ({ kind: "Recognition", title: a.title, body: a.detail, star: i ? "γ" : "β" })),
  {
    kind: "Languages",
    title: "Three languages on comms",
    body: (
      <span className="mt-1 grid max-w-sm gap-2">
        {languages.map((l) => (
          <span key={l.name} className="flex items-center gap-3">
            <span className="w-16 text-foreground">{l.name}</span>
            <span className="h-px flex-1 bg-white/15">
              <span className="block h-px bg-accent-soft shadow-[0_0_8px_#60a5fa]" style={{ width: `${l.value}%` }} />
            </span>
            <span className="readout w-24 text-right text-[0.7rem]">{l.level}</span>
          </span>
        ))}
      </span>
    ),
    star: "δ",
  },
  {
    kind: "Volunteering",
    title: volunteering.role,
    body: (
      <>
        {volunteering.org}, {volunteering.location}.
        <br />
        {volunteering.bullets[0].body}
      </>
    ),
    star: "ε",
  },
  ...references.map((r, i) => ({
    kind: "Reference",
    title: r.name,
    body: (
      <>
        {r.role}
        <br />
        <a href={`mailto:${r.email}`} className="text-accent-soft underline-offset-4 hover:underline">
          {r.email}
        </a>
      </>
    ),
    star: i ? "η" : "ζ",
  })),
];

/**
 * Credentials charted as a constellation. The stars themselves live in the
 * 3D scene, on the left; pick one there or from the list here.
 */
export function Deck() {
  const root = useRef<HTMLElement>(null);
  const active = useSpace((s) => s.star);

  useGSAP(
    () => {
      if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
      gsap.fromTo("[data-readout] > *", { opacity: 0, y: 12 }, { opacity: 1, y: 0, stagger: 0.05, duration: 0.45, ease: "power3.out" });
    },
    { scope: root, dependencies: [active], revertOnUpdate: true },
  );

  const pick = (i: number) => {
    if (i === space.get().star) return;
    space.set({ star: i });
    sound.lock(i);
  };

  const e = ENTRIES[active];

  return (
    <section id="credentials" ref={root} className="relative scroll-mt-16 py-24 sm:py-32">
      <div className="mx-auto grid w-full max-w-[var(--shell)] gap-8 px-5 sm:px-8 lg:min-h-[80vh] lg:grid-cols-[1.1fr_1fr] lg:items-center">
        <div className="flex h-[48vh] flex-col justify-between lg:h-full">
          <header>
            <p className="eyebrow" data-reveal>Station 04 · star chart</p>
            <h2 className="h-section mt-4 max-w-md text-[clamp(2rem,5vw,3.4rem)]" data-split="lines">
              Training, recognition <em className="accent-type font-normal text-accent-soft">&amp; references</em>
            </h2>
          </header>
          <p className="readout flex items-center gap-2 text-[0.68rem] uppercase tracking-[0.22em] text-muted-foreground">
            <CursorClick size={14} aria-hidden="true" /> Click a star · drag to turn the sky
          </p>
        </div>

        <div className="rounded-2xl bg-background/55 p-6 backdrop-blur-md sm:p-8">
          <div className="grid gap-5 sm:grid-cols-[4.5rem_1fr]" aria-live="polite">
            <p className="accent-type text-6xl leading-none text-accent-soft" aria-hidden="true">{e.star}</p>
            <div data-readout key={active}>
              <p className="readout text-[0.65rem] uppercase tracking-[0.25em] text-accent-soft">
                {e.kind} · {String(active + 1).padStart(2, "0")} / {String(ENTRIES.length).padStart(2, "0")}
              </p>
              <h3 className="accent-type mt-2 text-[clamp(1.6rem,3.4vw,2.3rem)] leading-tight">{e.title}</h3>
              <div className="mt-3 text-[0.95rem] leading-relaxed text-muted-foreground">{e.body}</div>
            </div>
          </div>

          <ul className="mt-7 flex flex-wrap gap-1.5 border-t border-white/10 pt-5">
            {ENTRIES.map((x, i) => (
              <li key={i}>
                <button
                  type="button"
                  onClick={() => pick(i)}
                  aria-pressed={i === active}
                  aria-label={`${x.kind}: ${x.title}`}
                  className={cn(
                    "accent-type grid h-9 w-9 place-items-center rounded-full border text-lg transition",
                    i === active
                      ? "border-accent-soft text-accent-soft"
                      : "border-white/10 text-muted-foreground hover:border-white/30 hover:text-foreground",
                  )}
                >
                  {x.star}
                </button>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}
