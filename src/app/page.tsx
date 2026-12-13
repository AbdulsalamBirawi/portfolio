import { Motion } from "@/components/Motion";
import { Nav } from "@/components/Nav";
import { Hero } from "@/components/Hero";
import { SpaceCanvas } from "@/components/space/SpaceCanvas";
import { CursorGlow, ScrollProgress } from "@/components/interactive";
import { CursorTag, LaunchGate } from "@/components/launch";
import { Docking } from "@/components/Docking";
import { Missions } from "@/components/Missions";
import { Hire } from "@/components/Hire";
import { Deck } from "@/components/Deck";
import { Contact, Footer, StackSection } from "@/components/sections";

export default function Home() {
  return (
    <div className="grain">
      <a
        href="#about"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[70] focus:rounded-full focus:bg-foreground focus:px-5 focus:py-3 focus:text-sm focus:text-background"
      >
        Skip to content
      </a>

      {/* Ambient layers, behind everything */}
      <noscript>
        <style>{`.launch-gate{display:none!important}`}</style>
      </noscript>
      <LaunchGate />
      <CursorTag />

      <SpaceCanvas />
      <CursorGlow />
      <ScrollProgress />

      <Nav />

      <Motion>
        <main className="relative z-10">
          <Hero />
          <Docking />
          <Missions />
          <Hire />
          <StackSection />
          <Deck />
          <Contact />
        </main>
        <Footer />
      </Motion>
    </div>
  );
}
