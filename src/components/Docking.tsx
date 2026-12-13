import { CursorClick } from "@phosphor-icons/react/dist/ssr";
import { experience, profile } from "@/content/cv";

const SERVICES = [
  { title: "End-to-end features", body: "Next.js, Node.js, SQL: API to UI to deploy" },
  { title: "Auth & verification", body: "OTP, Nafath SSO, JWT, multi-channel checks" },
  { title: "Testing & delivery", body: "Jest, Cypress, GitLab CI, Docker, Vercel" },
];

/**
 * "About" stop. The text sits on the left; the orbital station in the 3D
 * scene fills the right. Clicking the station docks a shuttle.
 */
export function Docking() {
  return (
    <section id="about" className="relative scroll-mt-16 py-28 sm:py-40">
      <div className="mx-auto grid w-full max-w-[var(--shell)] gap-12 px-5 sm:px-8 lg:grid-cols-2">
        <div>
          <p className="eyebrow text-accent-soft" data-reveal="left">
            Station 01 · crew profile
          </p>
          <h2 className="accent-type mt-4 text-[clamp(2.6rem,6vw,4.4rem)] leading-[1.02]" data-split="lines">
            Hello, I&apos;m <em className="text-accent-soft">Abdalsalam</em>
          </h2>
          <p className="mt-6 max-w-lg text-lg leading-relaxed text-secondary" data-reveal>
            {profile.title} in {profile.location.split(",")[0]}. 6+ years building fintech and
            identity-verification platforms used by 50+ companies, processing tens of thousands
            of verifications a month.
          </p>
          <p className="readout mt-5 text-[0.7rem] uppercase tracking-[0.2em] text-muted-foreground" data-reveal>
            {profile.tagline}
          </p>

          <div className="mt-12 grid gap-10 sm:grid-cols-2">
            <div data-reveal>
              <p className="eyebrow">What I do</p>
              <ol className="mt-5 grid gap-5">
                {SERVICES.map((s, i) => (
                  <li key={s.title} className="group flex gap-3">
                    <span className="readout pt-1 text-xs text-accent-soft">0{i + 1}</span>
                    <div>
                      <h3 className="accent-type text-xl leading-tight transition-colors group-hover:text-accent-soft">
                        {s.title}
                      </h3>
                      <p className="mt-1 text-sm text-muted-foreground">{s.body}</p>
                    </div>
                  </li>
                ))}
              </ol>
            </div>
            <div data-reveal>
              <p className="eyebrow">Where I&apos;ve flown</p>
              <ol className="mt-5 grid gap-4">
                {experience.slice(0, 3).map((job) => (
                  <li key={job.company}>
                    <h3 className="accent-type text-xl leading-tight">{job.company.replace(", T2", "")}</h3>
                    <p className="mt-1 text-sm text-muted-foreground">
                      {job.role} · {job.period}
                    </p>
                  </li>
                ))}
              </ol>
            </div>
          </div>

          <a
            href="/resume"
            className="mt-10 inline-block text-sm font-semibold text-accent-soft underline-offset-4 hover:underline"
          >
            View full CV ↓
          </a>
        </div>

        <p className="readout hidden items-center gap-2 self-end justify-self-end text-[0.68rem] uppercase tracking-[0.22em] text-muted-foreground lg:flex">
          <CursorClick size={14} aria-hidden="true" /> Click the station to dock · drag to turn it
        </p>
      </div>
    </section>
  );
}
