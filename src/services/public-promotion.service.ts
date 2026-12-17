import { cache } from "react";
import { getFirestore } from "firebase-admin/firestore";
import { getFirebaseAdminApp, isFirebaseAdminConfigured } from "@/lib/firebase/admin";
import { DEFAULT_PROMOTION, PROMOTIONS } from "@/constants/promotions";
import type { Promotion } from "@/types/promotion";

function timestampMillis(value: unknown): number | null {
  if (typeof value === "object" && value !== null && "toDate" in value) {
    return (value as { toDate: () => Date }).toDate().getTime();
  }
  const date = new Date(String(value || ""));
  return Number.isNaN(date.getTime()) ? null : date.getTime();
}

export const getActivePromotionalBanners = cache(async (): Promise<Promotion[]> => {
  if (!isFirebaseAdminConfigured()) return [...PROMOTIONS];

  try {
    const firestore = getFirestore(getFirebaseAdminApp());
    const snapshot = await firestore
      .collection("promotionalBanners")
      .where("status", "==", "active")
      .orderBy("displayOrder", "asc")
      .orderBy("createdAt", "desc")
      .limit(20)
      .get();

    const now = Date.now();
    const banners: Promotion[] = [];

    for (const document of snapshot.docs) {
      const data = document.data();
      const start = timestampMillis(data.startAt);
      const end = timestampMillis(data.endAt);
      if (start !== null && now < start) continue;
      if (end !== null && now >= end) continue;

      if (typeof data.campaignId === "string" && data.campaignId) {
        const campaign = await firestore.collection("promotionalCampaigns").doc(data.campaignId).get();
        if (!campaign.exists) continue;
        const campaignData = campaign.data() || {};
        if (campaignData.status !== "active") continue;
        const campaignStart = timestampMillis(campaignData.startAt);
        const campaignEnd = timestampMillis(campaignData.endAt);
        if (campaignStart !== null && now < campaignStart) continue;
        if (campaignEnd !== null && now >= campaignEnd) continue;
      }

      if (typeof data.imageUrl !== "string" || !data.imageUrl) continue;
      try {
        if (!data.imageUrl.startsWith("/")) {
          const url = new URL(data.imageUrl);
          if (url.protocol !== "http:" && url.protocol !== "https:") continue;
        }
      } catch {
        continue;
      }

      const ctaUrl = typeof data.ctaUrl === "string" ? data.ctaUrl : "";
      if (ctaUrl) {
        if (!ctaUrl.startsWith("/")) {
          try {
            const url = new URL(ctaUrl);
            if (url.protocol !== "http:" && url.protocol !== "https:") continue;
          } catch {
            continue;
          }
        }
      }

      banners.push({
        id: document.id,
        title: typeof data.title === "string" ? data.title : "",
        description: typeof data.subtitle === "string" ? data.subtitle : "",
        image: data.imageUrl,
        imageAlt: typeof data.title === "string" ? data.title : "Promotional banner",
        primaryCtaText: typeof data.ctaText === "string" ? data.ctaText : "View Details",
        primaryCtaHref: ctaUrl || "/shop",
        isActive: true,
      });
    }

    return banners;
  } catch {
    return [...PROMOTIONS];
  }
});

export function getSafeHomepagePromotion(banners: Promotion[]): Promotion {
  return banners[0] || DEFAULT_PROMOTION;
}
