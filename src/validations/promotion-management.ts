import type { CampaignStatus, CampaignType } from "@/types/promotion-management";

export interface PromotionValidationResult<T> {
  success: boolean;
  fields: Record<string, string[]>;
  value?: T;
}

function text(value: unknown, max: number): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed.length <= max ? trimmed : null;
}

function safeUrl(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  if (!trimmed) return "";
  if (trimmed.startsWith("/") && !trimmed.startsWith("//")) return trimmed;
  try {
    const url = new URL(trimmed);
    return url.protocol === "http:" || url.protocol === "https:" ? url.toString() : null;
  } catch {
    return null;
  }
}

export interface CampaignInput {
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
}

export function validateCampaign(input: Partial<CampaignInput>): PromotionValidationResult<CampaignInput> {
  const fields: Record<string, string[]> = {};
  const identifier = normalizeIdentifier(typeof input.identifier === "string" ? input.identifier : "");
  const name = text(input.name, 120);
  const internalDescription = text(input.internalDescription ?? "", 1000);
  const publicHeadline = text(input.publicHeadline, 160);
  const publicDescription = text(input.publicDescription ?? "", 500);
  const campaignType = input.campaignType;
  const startAt = typeof input.startAt === "string" ? input.startAt.trim() : "";
  const endAt = typeof input.endAt === "string" ? input.endAt.trim() : "";
  const status = input.status;
  const priority = typeof input.priority === "number" ? input.priority : 0;
  const destinationUrl = safeUrl(input.destinationUrl);
  const couponId = typeof input.couponId === "string" && input.couponId.trim() ? input.couponId.trim() : null;

  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(identifier)) fields.identifier = ["Identifier must be lowercase and use hyphen-separated words."];
  if (!name) fields.name = ["Campaign name is required."];
  if (internalDescription === null) fields.internalDescription = ["Internal description is too long."];
  if (!publicHeadline) fields.publicHeadline = ["Public headline is required."];
  if (publicDescription === null) fields.publicDescription = ["Public description is too long."];
  if (!["banner", "discount", "seasonal", "product", "category"].includes(campaignType || "")) fields.campaignType = ["Invalid campaign type."];

  const start = startAt ? new Date(startAt) : null;
  const end = endAt ? new Date(endAt) : null;
  if (!start || Number.isNaN(start.getTime())) fields.startAt = ["Start date and time are required."];
  if (!end || Number.isNaN(end.getTime())) fields.endAt = ["End date and time are required."];
  if (start && end && !Number.isNaN(start.getTime()) && !Number.isNaN(end.getTime()) && end.getTime() <= start.getTime()) fields.endAt = ["End date must be later than start date."];

  if (!["draft", "scheduled", "active", "paused", "completed"].includes(status || "")) fields.status = ["Invalid campaign status."];
  if (!Number.isInteger(priority) || priority < 0 || priority > 100) fields.priority = ["Display priority must be an integer from 0 to 100."];
  if (destinationUrl === null) fields.destinationUrl = ["Enter a valid HTTP, HTTPS or relative URL."];

  const targetProductIds = Array.isArray(input.targetProductIds)
    ? input.targetProductIds.filter((value): value is string => typeof value === "string").map((value) => value.trim()).filter(Boolean)
    : [];
  const targetCategoryIds = Array.isArray(input.targetCategoryIds)
    ? input.targetCategoryIds.filter((value): value is string => typeof value === "string").map((value) => value.trim()).filter(Boolean)
    : [];

  if (Object.keys(fields).length > 0) return { success: false, fields };

  return {
    success: true,
    fields: {},
    value: {
      identifier,
      name: name as string,
      internalDescription: internalDescription as string,
      publicHeadline: publicHeadline as string,
      publicDescription: publicDescription as string,
      campaignType: campaignType as CampaignType,
      startAt,
      endAt,
      status: status as CampaignStatus,
      targetProductIds,
      targetCategoryIds,
      priority: priority as number,
      destinationUrl: destinationUrl as string,
      couponId,
    },
  };
}

export function normalizeIdentifier(value: string): string {
  return value.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
}

export interface BannerInput {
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
  imageAssetId?: string | null;
  desktopImageAssetId?: string | null;
  mobileImageAssetId?: string | null;
  imageAltText?: string;
}

export function validateBanner(input: Partial<BannerInput>): PromotionValidationResult<BannerInput> {
  const fields: Record<string, string[]> = {};
  const title = text(input.title, 160);
  const subtitle = text(input.subtitle ?? "", 500);
  const imageUrl = safeUrl(input.imageUrl);
  const desktopImageUrl = safeUrl(input.desktopImageUrl ?? "");
  const mobileImageUrl = safeUrl(input.mobileImageUrl ?? "");
  const ctaText = text(input.ctaText ?? "", 60);
  const ctaUrl = safeUrl(input.ctaUrl ?? "");
  const displayOrder = typeof input.displayOrder === "number" ? input.displayOrder : 0;
  const startAt = typeof input.startAt === "string" ? input.startAt.trim() : "";
  const endAt = typeof input.endAt === "string" ? input.endAt.trim() : "";
  const status = input.status;
  const campaignId = typeof input.campaignId === "string" && input.campaignId.trim() ? input.campaignId.trim() : null;

  if (!title) fields.title = ["Banner title is required."];
  if (subtitle === null) fields.subtitle = ["Banner subtitle is too long."];
  if (!imageUrl) fields.imageUrl = ["A valid banner image URL is required."];
  if (desktopImageUrl === null) fields.desktopImageUrl = ["Enter a valid desktop image URL."];
  if (mobileImageUrl === null) fields.mobileImageUrl = ["Enter a valid mobile image URL."];
  if (ctaText === null) fields.ctaText = ["Call-to-action text is too long."];
  if (ctaUrl === null) fields.ctaUrl = ["Enter a valid call-to-action URL."];
  if (!Number.isInteger(displayOrder) || displayOrder < 0) fields.displayOrder = ["Display order must be a non-negative integer."];

  const start = startAt ? new Date(startAt) : null;
  const end = endAt ? new Date(endAt) : null;
  if (!start || Number.isNaN(start.getTime())) fields.startAt = ["Start date and time are required."];
  if (!end || Number.isNaN(end.getTime())) fields.endAt = ["End date and time are required."];
  if (start && end && !Number.isNaN(start.getTime()) && !Number.isNaN(end.getTime()) && end.getTime() <= start.getTime()) fields.endAt = ["End date must be later than start date."];
  if (status !== "active" && status !== "inactive") fields.status = ["Invalid banner status."];

  if (Object.keys(fields).length > 0) return { success: false, fields };

  return {
    success: true,
    fields: {},
    value: {
      title: title as string,
      subtitle: subtitle as string,
      imageUrl: imageUrl as string,
      desktopImageUrl: desktopImageUrl as string,
      mobileImageUrl: mobileImageUrl as string,
      ctaText: ctaText as string,
      ctaUrl: ctaUrl as string,
      displayOrder: displayOrder as number,
      startAt,
      endAt,
      status: status as "active" | "inactive",
      campaignId,
      imageAssetId: typeof input.imageAssetId === "string" && input.imageAssetId.trim() ? input.imageAssetId.trim() : null,
      desktopImageAssetId: typeof input.desktopImageAssetId === "string" && input.desktopImageAssetId.trim() ? input.desktopImageAssetId.trim() : null,
      mobileImageAssetId: typeof input.mobileImageAssetId === "string" && input.mobileImageAssetId.trim() ? input.mobileImageAssetId.trim() : null,
      imageAltText: typeof input.imageAltText === "string" ? input.imageAltText.trim().slice(0, 300) : "",
    },
  };
}
