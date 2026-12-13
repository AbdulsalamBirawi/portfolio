"use client";

import { useRef } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";
import { ArrowRight } from "@phosphor-icons/react";
import { profile, yearsOfExperience } from "@/content/cv";
import { space } from "@/lib/space";

gsap.registerPlugin(ScrollTrigger, useGSAP);

type Mode = {
  eyebrow: string;
  title: React.ReactNode;
  body: string;
  cta: string;
  subject: string;
  caption: string;
};

const MODES: Mode[] = [
  {
    eyebrow: "Join the crew · Teams & companies",
    title: (
      <>
        One node in <em className="accent-type font-normal text-accent-soft">a bigger network.</em>
      </>
    ),
    body: `Senior software engineering roles in product teams. ${yearsOfExperience}+ years owning features end-to-end, leading re-architecture and mentoring developers through code review.`,
    cta: "Hire me for your team",
    subject: "Senior software engineering role",
    caption: `Full-time · ${profile.availability.toLowerCase()}`,
  },
  {
    eyebrow: "Solo mission · Startups & 1:1",
    title: (
      <>
        One lander, <em className="accent-type font-normal text-accent-soft">straight to the surface.</em>
      </>
    ),
    body: "For founders and small teams: from idea to a launch-ready MVP in Next.js and Node.js, tested and deployed, with clean code your next hire can pick up on day one.",
    cta: "Start a project",
    subject: "Freelance project",
    caption: "Selective freelance work",
  },
];

/**
 * Pinned over the moon in the 3D scene. Scrolling through it plays out two
 * ways to work together: a satellite network (teams) gives way to a single
 * lander touching down (solo). The pin's progress drives the 3D scene.
 */
export function Hire() {
  const root = useRef<HTMLElement>(null);

  useGSAP(
    () => {
      const q = gsap.utils.selector(root);
      const pin = q("[data-pin]")[0];
      const [m1, m2] = q<HTMLElement>("[data-mode]");
      const t1 = m1.querySelectorAll("[data-htext] > *");
      const t2 = m2.querySelectorAll("[data-htext] > *");

      const mm = gsap.matchMedia();
      mm.add("(prefers-reduced-motion: no-preference)", () => {
        gsap.set(m2, { autoAlpha: 1 });
        gsap.set(t2, { autoAlpha: 0, y: 30 });

        gsap.fromTo(
          t1,
          { autoAlpha: 0, y: 30 },
          {
            autoAlpha: 1,
            y: 0,
            stagger: 0.05,
            scrollTrigger: { trigger: pin, start: "top 80%", end: "top 20%", scrub: 0.6 },
          },
        );

        gsap
          .timeline({
            scrollTrigger: {
              trigger: pin,
              start: "top top",
              end: "+=200%",
              pin: true,
              scrub: 0.7,
              anticipatePin: 1,
              onUpdate: (self) => space.set({ hire: self.progress }),
              onLeaveBack: () => space.set({ hire: 0 }),
            },
          })
          .to({}, { duration: 0.35 })
          .to(t1, { autoAlpha: 0, y: -30, stagger: 0.03, duration: 0.25 })
          .to(t2, { autoAlpha: 1, y: 0, stagger: 0.05, duration: 0.3 }, "+=0.05")
          .to(q("[data-step-bar]"), { scaleX: 1, duration: 0.6 }, 0.35)
          .to(q("[data-step='2']"), { color: "#93c5fd", duration: 0.1 }, 0.6)
          .to({}, { duration: 0.6 });
      });
      return () => mm.revert();
    },
    { scope: root },
  );

  return (
    <section id="hire" ref={root} className="relative scroll-mt-0">
      <div data-pin className="relative min-h-dvh overflow-hidden">
        {MODES.map((m, mi) => (
          <div
            key={m.subject}
            data-mode
            className={
              mi === 0
                ? "relative flex min-h-dvh flex-col items-center px-5 pb-20 pt-28 text-center"
                : "hire-mode-2 relative flex min-h-dvh flex-col items-center px-5 pb-20 pt-28 text-center"
            }
          >
            <div data-htext className="max-w-xl">
              <p className="readout text-[0.68rem] font-semibold uppercase tracking-[0.24em] text-accent-soft">
                {m.eyebrow}
              </p>
              <h2 className="h-section mt-4 text-[clamp(2rem,5vw,3.4rem)]">{m.title}</h2>
              <p className="mx-auto mt-4 max-w-md text-secondary">{m.body}</p>
              <a
                href={`mailto:${profile.email}?subject=${encodeURIComponent(m.subject)}`}
                data-cursor="Say hi"
                className="mt-7 inline-flex min-h-11 items-center gap-2 rounded-full bg-foreground px-6 text-sm font-semibold text-background transition hover:bg-accent hover:text-white"
              >
                {m.cta} <ArrowRight size={14} aria-hidden="true" />
              </a>
              <p className="readout mt-4 text-[0.66rem] uppercase tracking-[0.24em] text-muted-foreground">{m.caption}</p>
            </div>
          </div>
        ))}

        {/* Step indicator */}
        <div className="readout absolute bottom-8 left-1/2 z-10 flex -translate-x-1/2 items-center gap-3 text-xs" aria-hidden="true">
          <span className="text-accent-soft">01 · Teams</span>
          <span className="relative h-px w-20 bg-white/20">
            <span data-step-bar className="absolute inset-0 origin-left scale-x-0 bg-accent-soft" />
          </span>
          <span data-step="2" className="text-muted-foreground">Solo · 02</span>
        </div>
      </div>
    </section>
  );
}
