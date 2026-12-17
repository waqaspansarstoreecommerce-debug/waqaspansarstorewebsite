export interface StoreSettings {
  general: {
    storeName: "WAQAS PANSAR STORE";
    storeDescription: string;
    websiteUrl: string;
    defaultLanguage: string;
    currency: "PKR";
    country: "Pakistan";
    timezone: "Asia/Karachi";
  };
  contact: {
    businessPhone: string;
    whatsappNumber: string;
    businessEmail: string;
    contactPageEmail: string;
  };
  address: {
    shopNumber: string;
    market: string;
    area: string;
    city: string;
    country: string;
  };
  social: {
    facebook: string;
    instagram: string;
    tiktok: string;
    youtube: string;
    pinterest: string;
    linkedin: string;
    threads: string;
  };
  branding: {
    logoUrl: string;
    faviconUrl: string;
    primaryColor: string;
    secondaryColor: string;
    accentColor: string;
    logoAssetId?: string | null;
    faviconAssetId?: string | null;
  };
  preferences: {
    defaultLanguage: string;
    urduAvailable: boolean;
    rtlSupport: boolean;
    currencyDisplay: string;
    timezone: "Asia/Karachi";
    deliveryCharge: number;
    freeShippingMinimum: number | null;
  };
  seo: {
    title: string;
    description: string;
    keywords: string;
    socialImageUrl: string;
    socialImageAssetId?: string | null;
  };
}
