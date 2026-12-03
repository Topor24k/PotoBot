import { Hero } from "@/components/home/hero";
import { HomeExperience } from "@/components/home/home-experience";
import { CtaBand, HowItWorks, SiteFooter } from "@/components/home/sections";
import { StickyCta } from "@/components/home/sticky-cta";
import { SiteHeader } from "@/components/site/site-header";

export default function HomePage() {
  return (
    <>
      <HomeExperience />
      <SiteHeader wide className="bg-background/80 backdrop-blur-md" />
      <main id="main" className="flex-1">
        <Hero />
        <HowItWorks />
        <CtaBand />
      </main>
      <SiteFooter />
      <StickyCta />
    </>
  );
}
