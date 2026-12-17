import { BUSINESS_CONFIG } from "@/config/business";
import type { StoreSettings } from "@/types/store-settings";

export const DEFAULT_STORE_SETTINGS: StoreSettings = Object.freeze({
  general: Object.freeze({
    storeName: "WAQAS PANSAR STORE",
    storeDescription: "Herbal products, natural products and pansar essentials.",
    websiteUrl: BUSINESS_CONFIG.website,
    defaultLanguage: "English",
    currency: "PKR",
    country: "Pakistan",
    timezone: "Asia/Karachi",
  }),
  contact: Object.freeze({
    businessPhone: BUSINESS_CONFIG.phoneDisplay,
    whatsappNumber: BUSINESS_CONFIG.phoneInternational,
    businessEmail: BUSINESS_CONFIG.email,
    contactPageEmail: BUSINESS_CONFIG.email,
  }),
  address: Object.freeze({
    shopNumber: "128",
    market: "Babar Market",
    area: "Landhi",
    city: "Karachi",
    country: "Pakistan",
  }),
  social: Object.freeze({
    facebook: "https://www.facebook.com/profile.php?id=61582018901725",
    instagram: "https://www.instagram.com/waqas.pansar.store/",
    tiktok: "https://www.tiktok.com/@waqas.pansar.store",
    youtube: "https://www.youtube.com/@WaqasPansarStore.Ecommerce",
    pinterest: "https://www.pinterest.com/waqaspansar",
    linkedin: "",
    threads: "",
  }),
  branding: Object.freeze({
    logoUrl: "",
    faviconUrl: "",
    primaryColor: "#153f34",
    secondaryColor: "#f7f2e8",
    accentColor: "#c5a35a",
  }),
  preferences: Object.freeze({
    defaultLanguage: "English",
    urduAvailable: true,
    rtlSupport: false,
    currencyDisplay: "PKR",
    timezone: "Asia/Karachi",
    deliveryCharge: 0,
    freeShippingMinimum: null,
  }),
  seo: Object.freeze({
    title: "WAQAS PANSAR STORE",
    description: "Herbal products, natural products and pansar essentials.",
    keywords: "",
    socialImageUrl: "",
  }),
});
