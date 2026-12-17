export interface Promotion {
  id: string;
  title: string;
  description: string;
  image: string;
  imageAlt: string;
  primaryCtaText: string;
  primaryCtaHref: string;
  secondaryCtaText?: string;
  secondaryCtaHref?: string;
  startDate?: string;
  endDate?: string;
  isActive: boolean;
}
