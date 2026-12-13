import { ArrowDown, ArrowUpRight } from "@phosphor-icons/react/dist/ssr";
import { profile, stack } from "@/content/cv";
import { Magnetic, Marquee } from "@/components/interactive";

// Everything on the CV except the "Familiar" group.
const STACK_RIBBON = stack.filter((g) => g.label !== "Familiar").flatMap((g) => g.items);

export function Hero() {
  return (
    <section
      id="top"
      className="relative flex min-h-dvh flex-col justify-center overflow-hidden pt-28 pb-10"
    >
      <div className="mx-auto w-full max-w-[var(--shell)] px-5 sm:px-8">
        <p
          className="eyebrow flex items-center gap-2.5"
          data-reveal="left"
        >
          <span className="relative flex h-2 w-2">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-success opacity-70" />
            <span className="relative inline-flex h-2 w-2 rounded-full bg-success" />
          </span>
          Available for senior engineering roles · {profile.availability}
        </p>

        {/* Kinetic display type — characters rise into place */}
        <h1 className="display mt-7 text-[clamp(3rem,10.5vw,8.5rem)]">
          <span className="sr-only">{profile.name}</span>
          <span aria-hidden="true" className="block">
            <span className="shimmer block" data-split>
              Abdalsalam
            </span>
            <span
              className="block text-muted-foreground/80"
              data-split
            >
              Al Birawi
            </span>
          </span>
        </h1>

        <div className="mt-10 grid gap-12 lg:grid-cols-[minmax(0,34rem)_auto] lg:items-end lg:justify-between">
          <div>
            <p
              className="max-w-prose text-lg leading-relaxed text-secondary sm:text-xl"
              data-split="lines"
            >
              {profile.title} building fintech and identity-verification
              platforms end-to-end with React, Next.js, Node.js and TypeScript.
            </p>

            <div className="mt-10 flex flex-wrap items-center gap-4" data-reveal>
              <Magnetic>
                <a
                  href={`mailto:${profile.email}`}
                  className="group relative inline-flex min-h-13 items-center gap-2 overflow-hidden rounded-full bg-foreground px-7 py-3.5 text-sm font-medium text-background"
                >
                  {/* Sheen sweeping across the button on hover */}
                  <span className="absolute inset-0 -translate-x-full bg-gradient-to-r from-transparent via-white/45 to-transparent transition-transform duration-700 group-hover:translate-x-full" />
                  <span className="relative">Start a conversation</span>
                  <ArrowUpRight
                    size={16}
                    weight="bold"
                    aria-hidden="true"
                    className="relative transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                  />
                </a>
              </Magnetic>

              <a
                href="#missions"
                className="beam-border inline-flex min-h-13 items-center gap-2 rounded-full border border-border px-7 py-3.5 text-sm font-medium transition-colors duration-300 hover:text-accent-soft"
              >
                See the work
              </a>
            </div>
          </div>

        </div>
      </div>

      {/* Tech ribbon, scrolling continuously */}
      <div className="relative mt-14 border-y border-border/60 bg-background/40 backdrop-blur-sm">
        <Marquee items={STACK_RIBBON} />
      </div>

      <a
        href="#about"
        className="mx-auto mt-8 flex w-fit items-center gap-2 text-xs text-muted-foreground transition-colors hover:text-foreground"
      >
        <ArrowDown size={14} aria-hidden="true" className="animate-bounce" />
        Scroll to fly in
      </a>
    </section>
  );
}
