import type { Promotion } from "@/types/promotion";

export const DEFAULT_PROMOTION: Promotion = Object.freeze({
  id: "brand-discovery-banner",
  title: "Discover the Natural Goodness",
  description:
    "Explore our collection of herbal ingredients and natural products at WAQAS PANSAR STORE.",
  image: "https://res.cloudinary.com/dydq149pq/image/upload/v1798495195/waqas-pansar-store/site/hero.jpg",
  imageAlt: "Natural botanical ingredients and traditional herbal selections",
  primaryCtaText: "Shop Now",
  primaryCtaHref: "/shop",
  secondaryCtaText: "Explore Products",
  secondaryCtaHref: "/categories",
  isActive: true,
});

export const PROMOTIONS: readonly Promotion[] = Object.freeze([DEFAULT_PROMOTION]);

export function getActivePromotion(promotions = PROMOTIONS, now?: Date): Promotion {
  const activePromotion = promotions.find((promotion) => {
    if (!promotion.isActive) return false;

    if (now && promotion.startDate && new Date(promotion.startDate).getTime() > now.getTime()) {
      return false;
    }

    if (now && promotion.endDate && new Date(promotion.endDate).getTime() < now.getTime()) {
      return false;
    }

    return true;
  });

  return activePromotion ?? DEFAULT_PROMOTION;
}
