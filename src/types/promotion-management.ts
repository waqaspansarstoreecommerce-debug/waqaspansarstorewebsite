export type CampaignStatus = "draft" | "scheduled" | "active" | "paused" | "completed";
export type CampaignType = "banner" | "discount" | "seasonal" | "product" | "category";

export interface PromotionalCampaign {
  id: string;
  identifier: string;
  name: string;
  internalDescription: string;
  publicHeadline: string;
  publicDescription: string;
  campaignType: CampaignType;
  startAt: string;
  endAt: string;
  status: CampaignStatus;
  targetProductIds: string[];
  targetCategoryIds: string[];
  priority: number;
  destinationUrl: string;
  couponId: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface PromotionalBanner {
  id: string;
  title: string;
  subtitle: string;
  imageUrl: string;
  desktopImageUrl: string;
  mobileImageUrl: string;
  ctaText: string;
  ctaUrl: string;
  displayOrder: number;
  startAt: string;
  endAt: string;
  status: "active" | "inactive";
  campaignId: string | null;
  createdAt: string;
  updatedAt: string;
}
