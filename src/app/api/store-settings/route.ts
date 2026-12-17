import { NextResponse } from "next/server";
import { getPublicStoreSettings } from "@/services/public-store-settings.service";

export async function GET() {
  try {
    const settings = await getPublicStoreSettings();
    return NextResponse.json({
      success: true,
      settings: {
        general: {
          storeName: settings.general.storeName,
          storeDescription: settings.general.storeDescription,
          websiteUrl: settings.general.websiteUrl,
          defaultLanguage: settings.general.defaultLanguage,
          currency: settings.general.currency,
          country: settings.general.country,
          timezone: settings.general.timezone,
        },
        contact: settings.contact,
        address: settings.address,
        social: settings.social,
        branding: settings.branding,
        seo: settings.seo,
      },
    });
  } catch {
    const { DEFAULT_STORE_SETTINGS } = await import("@/config/store-settings");
    return NextResponse.json({
      success: true,
      settings: {
        general: DEFAULT_STORE_SETTINGS.general,
        contact: DEFAULT_STORE_SETTINGS.contact,
        address: DEFAULT_STORE_SETTINGS.address,
        social: DEFAULT_STORE_SETTINGS.social,
        branding: DEFAULT_STORE_SETTINGS.branding,
        seo: DEFAULT_STORE_SETTINGS.seo,
      },
      fallback: true,
    });
  }
}
