import type { Metadata } from "next";
import { AboutHero } from "@/components/home/about/about-hero";
import { AboutContent } from "@/components/home/about/about-content";

export const metadata: Metadata = {
  title: "About Us",
  description:
    "Learn about WAQAS PANSAR STORE, our herbal and natural product focus, mission, values and store information.",
};

export default function AboutPage() {
  return (
    <div>
      <AboutHero />
      <AboutContent />
    </div>
  );
}
