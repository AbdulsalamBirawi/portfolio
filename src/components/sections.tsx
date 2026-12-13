import {
  ArrowUpRight,
  Envelope,
  LinkedinLogo,
  Phone,
  Stack,
} from "@phosphor-icons/react/dist/ssr";
import { profile, stack } from "@/content/cv";
import { Section } from "@/components/Section";
import { SignalArc } from "@/components/vectors";
import { StackTower } from "@/components/StackTower";
import { transmit } from "@/components/transmit";

/* -------------------------------------------------------------- Stack --- */

export function StackSection() {
  return (
    <Section
      id="stack"
      eyebrow="Instrumentation"
      title={<>The tools I <em className="accent-type font-normal text-accent-soft">reach for.</em></>}
      lead="End to end, from APIs and databases to UI, testing, CI/CD and deployment."
      icon={<Stack size={24} aria-hidden="true" />}
    >
      <dl className="border-t border-white/10" data-stagger>
        {stack.map((g, gi) => (
          <div
            key={g.label}
            className="group grid gap-3 border-b border-white/10 py-6 sm:grid-cols-[14rem_1fr] sm:items-baseline sm:gap-8"
          >
            <dt className="flex items-baseline gap-3">
              <span className="readout text-xs text-muted-foreground">0{gi + 1}</span>
              <span className="eyebrow transition-colors group-hover:text-accent-soft">{g.label}</span>
            </dt>
            <dd>
              <ul className="flex flex-wrap gap-x-5 gap-y-2">
                {g.items.map((item) => (
                  <li
                    key={item}
                    className={
                      g.label === "Familiar"
                        ? "text-lg text-muted-foreground"
                        : "accent-type text-[clamp(1.25rem,2.4vw,1.75rem)] leading-tight text-foreground transition-colors hover:text-accent-soft"
                    }
                  >
                    {item}
                  </li>
                ))}
              </ul>
            </dd>
          </div>
        ))}
      </dl>
    </Section>
  );
}

/* ------------------------------------------------------------ Contact --- */

export function Contact() {
  const channels = [
    { icon: Envelope, label: "Email", value: profile.email, href: `mailto:${profile.email}` },
    {
      icon: Phone,
      label: "Phone",
      value: profile.phone,
      href: `tel:${profile.phone.replace(/\s/g, "")}`,
    },
    { icon: LinkedinLogo, label: "LinkedIn", value: "Connect", href: profile.linkedin },
  ];

  return (
    <Section
      id="contact"
      eyebrow="Open channel"
      title={<>Let&apos;s build something <em className="accent-type font-normal text-accent-soft">worth shipping.</em></>}
      lead={`Open to senior software engineering roles and selective freelance work. ${profile.availability}. The fastest way to reach me is email.`}
      icon={<SignalArc className="h-6 w-6" />}
    >
      <ul className="max-w-3xl border-t border-white/10" data-stagger>
        {channels.map(({ icon: Icon, label, value, href }, i) => (
          <li key={label} className="border-b border-white/10">
            <a
              href={href}
              {...(href.startsWith("http") ? { target: "_blank", rel: "noreferrer" } : {})}
              data-cursor="Transmit"
              onPointerEnter={transmit}
              onFocus={transmit}
              className="transmit group relative flex items-center gap-5 overflow-hidden py-6 sm:gap-8 sm:py-8"
            >
              <span className="readout w-10 text-xs text-muted-foreground">0{i + 1}</span>
              <Icon size={22} className="text-accent-soft" aria-hidden="true" />
              <span className="eyebrow hidden w-24 sm:block">{label}</span>
              <span className="accent-type min-w-0 flex-1 text-[clamp(1rem,2vw,1.6rem)] leading-tight text-foreground [overflow-wrap:anywhere] transition-transform duration-500 group-hover:translate-x-2">
                {/* Let a long email wrap at the @, not mid-word. */}
                {value.includes("@") ? (
                  <>
                    {value.split("@")[0]}
                    <wbr />@{value.split("@")[1]}
                  </>
                ) : (
                  value
                )}
              </span>
              <ArrowUpRight
                size={22}
                aria-hidden="true"
                className="shrink-0 text-muted-foreground transition-transform duration-300 group-hover:-translate-y-1 group-hover:translate-x-1 group-hover:text-accent-soft"
              />
            </a>
          </li>
        ))}
      </ul>

    </Section>
  );
}

/* ------------------------------------------------------------- Footer --- */

export function Footer() {
  return (
    <footer className="hairline relative z-10 overflow-hidden bg-background/70 backdrop-blur-sm">
      <StackTower />
      <div className="relative mx-auto flex w-full max-w-[var(--shell)] flex-col gap-4 px-5 py-10 sm:flex-row sm:items-center sm:justify-between sm:px-8">
        <p className="text-sm text-muted-foreground">
          © {new Date().getFullYear()} {profile.name}
        </p>
        <p className="readout text-xs text-muted-foreground">
          Imagery courtesy of NASA · Built with Next.js
        </p>
      </div>
    </footer>
  );
}
