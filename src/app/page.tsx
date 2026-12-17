import { AnnouncementBar } from "@/components/layout/announcement-bar";
import { Header } from "@/components/layout/header";
import { Footer } from "@/components/layout/footer";
import { HomeHero } from "@/components/home/hero-section";
import { HomeTrustRow } from "@/components/home/trust-row";
import { FeaturedCategories } from "@/components/home/featured-categories";
import { BestSellingProducts } from "@/components/home/best-selling-products";
import { WhyChooseUs } from "@/components/home/why-choose-us";
import { TestimonialsSection } from "@/components/home/testimonials-section";
import { FreshArrivals } from "@/components/home/fresh-arrivals";
import { PromotionalBanner } from "@/components/home/promotional-banner";
import { NewsletterSection } from "@/components/home/newsletter-section";
import { FAQSection } from "@/components/home/faq-section";
import { ContactSection } from "@/components/home/contact-section";
import { getActivePromotionalBanners, getSafeHomepagePromotion } from "@/services/public-promotion.service";
import type { Metadata } from "next";
import { connection } from "next/server";
import { getPublicStoreSettings } from "@/services/public-store-settings.service";

export const metadata: Metadata = {
  title: "Natural Herbal & Pansar Products",
  description:
    "Explore carefully selected herbal ingredients and natural products from WAQAS PANSAR STORE in Karachi.",
};

export default async function HomePage() {
  await connection();
  const activeBanners = await getActivePromotionalBanners();
  const activePromotion = getSafeHomepagePromotion(activeBanners);
  const settings = await getPublicStoreSettings();

  return (
    <div className="flex min-h-screen flex-col">
      <AnnouncementBar text="Natural wellness essentials, delivered with care" />
      <Header storeName={settings.general.storeName} />
      <main className="mx-auto w-full max-w-[1280px] flex-1 px-4 py-8 sm:px-6 lg:px-8 lg:py-12">
        <HomeHero />
        <HomeTrustRow />
        <FeaturedCategories />
        <BestSellingProducts />
        <WhyChooseUs />
        <TestimonialsSection />
        <FreshArrivals />
        {activePromotion && <PromotionalBanner promotion={activePromotion} />}
        <NewsletterSection />
        <FAQSection />
        <ContactSection />
      </main>
      <Footer />
    </div>
  );
}
