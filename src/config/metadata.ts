import type { Metadata } from "next";
import { BUSINESS_CONFIG } from "@/config/business";

export const baseMetadata: Metadata = {
  title: {
    default: BUSINESS_CONFIG.brand,
    template: "%s | " + BUSINESS_CONFIG.brand,
  },
  description: "Herbal products, natural products and pansar essentials.",
  applicationName: BUSINESS_CONFIG.brand,
  metadataBase: new URL(BUSINESS_CONFIG.website),
};
