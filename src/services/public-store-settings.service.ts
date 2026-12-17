import { cache } from "react";
import { BUSINESS_CONFIG } from "@/config/business";
import { DEFAULT_STORE_SETTINGS } from "@/config/store-settings";
import { getStoreSettings } from "@/services/store-settings.service";
import type { StoreSettings } from "@/types/store-settings";

export type PublicStoreSettings = Pick<StoreSettings, "general" | "contact" | "address" | "social" | "branding" | "seo">;

export const getPublicStoreSettings = cache(async (): Promise<PublicStoreSettings> => {
  try {
    const settings = await getStoreSettings();
    return {
      general: settings.general,
      contact: settings.contact,
      address: settings.address,
      social: settings.social,
      branding: settings.branding,
      seo: settings.seo,
    };
  } catch {
    return {
      general: DEFAULT_STORE_SETTINGS.general,
      contact: DEFAULT_STORE_SETTINGS.contact,
      address: DEFAULT_STORE_SETTINGS.address,
      social: DEFAULT_STORE_SETTINGS.social,
      branding: DEFAULT_STORE_SETTINGS.branding,
      seo: DEFAULT_STORE_SETTINGS.seo,
    };
  }
});

export function normalizePublicSiteUrl(value: string): URL {
  try {
    const url = new URL(value);
    if (url.protocol !== "http:" && url.protocol !== "https:") {
      throw new Error("Unsupported website URL protocol.");
    }
    url.pathname = "/";
    url.search = "";
    url.hash = "";
    return url;
  } catch {
    return new URL(BUSINESS_CONFIG.website);
  }
}

export async function getPublicSiteUrl(): Promise<URL> {
  const settings = await getPublicStoreSettings();
  return normalizePublicSiteUrl(settings.general.websiteUrl);
}
