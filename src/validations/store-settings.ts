import type { StoreSettings } from "@/types/store-settings";

export interface StoreSettingsValidationResult {
  success: boolean;
  fields: Record<string, string[]>;
  value?: Partial<StoreSettings>;
}

const HEX_COLOR = /^#[0-9a-f]{6}$/i;

function text(value: unknown, max = 500): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed.length <= max ? trimmed : null;
}

function url(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  if (!trimmed) return "";
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === "http:" || parsed.protocol === "https:" ? parsed.toString() : null;
  } catch {
    return null;
  }
}

function email(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed) ? trimmed : null;
}

export function validateStoreSettings(input: unknown): StoreSettingsValidationResult {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    return { success: false, fields: { root: ["Settings must be an object."] } };
  }

  const body = input as Record<string, unknown>;
  const allowedSections = ["general", "contact", "address", "social", "branding", "preferences", "seo"];
  const unknownSections = Object.keys(body).filter((key) => !allowedSections.includes(key));
  if (unknownSections.length > 0) {
    return { success: false, fields: { root: ["Settings contain unsupported sections."] } };
  }

  const fields: Record<string, string[]> = {};
  const value: Partial<StoreSettings> = {};

  if (body.general !== undefined) {
    if (!body.general || typeof body.general !== "object") return { success: false, fields: { general: ["Invalid general settings."] } };
    const section = body.general as Record<string, unknown>;
    const allowed = ["storeDescription", "websiteUrl", "defaultLanguage"];
    if (Object.keys(section).some((key) => !allowed.includes(key))) return { success: false, fields: { general: ["Unsupported general setting."] } };

    const general: Partial<StoreSettings["general"]> = {};
    if (section.storeDescription !== undefined) {
      const item = text(section.storeDescription, 1000);
      if (item === null) fields.storeDescription = ["Store description is required and must be under 1000 characters."];
      else general.storeDescription = item;
    }
    if (section.websiteUrl !== undefined) {
      const item = url(section.websiteUrl);
      if (!item) fields.websiteUrl = ["Enter a valid HTTP or HTTPS website URL."];
      else general.websiteUrl = item;
    }
    if (section.defaultLanguage !== undefined) {
      const item = text(section.defaultLanguage, 50);
      if (!item) fields.defaultLanguage = ["Enter a default language."];
      else general.defaultLanguage = item;
    }
    if (Object.keys(general).length > 0) value.general = general as StoreSettings["general"];
  }

  if (body.contact !== undefined) {
    if (!body.contact || typeof body.contact !== "object") return { success: false, fields: { contact: ["Invalid contact settings."] } };
    const section = body.contact as Record<string, unknown>;
    const allowed = ["businessPhone", "whatsappNumber", "businessEmail", "contactPageEmail"];
    if (Object.keys(section).some((key) => !allowed.includes(key))) return { success: false, fields: { contact: ["Unsupported contact setting."] } };
    const contact: Partial<StoreSettings["contact"]> = {};
    for (const key of ["businessPhone", "whatsappNumber"] as const) {
      if (section[key] !== undefined) {
        const item = text(section[key], 30);
        if (item === null) fields[key] = ["Enter a valid phone number."];
        else contact[key] = item;
      }
    }
    for (const key of ["businessEmail", "contactPageEmail"] as const) {
      if (section[key] !== undefined) {
        const item = email(section[key]);
        if (!item) fields[key] = ["Enter a valid email address."];
        else contact[key] = item;
      }
    }
    if (Object.keys(contact).length > 0) value.contact = contact as StoreSettings["contact"];
  }

  if (body.address !== undefined) {
    if (!body.address || typeof body.address !== "object") return { success: false, fields: { address: ["Invalid address settings."] } };
    const section = body.address as Record<string, unknown>;
    const allowed = ["shopNumber", "market", "area", "city", "country"];
    if (Object.keys(section).some((key) => !allowed.includes(key))) return { success: false, fields: { address: ["Unsupported address setting."] } };
    const address: Partial<StoreSettings["address"]> = {};
    for (const key of allowed as Array<keyof StoreSettings["address"]>) {
      if (section[key] !== undefined) {
        const item = text(section[key], 100);
        if (item === null) fields[key] = ["Enter a valid address value."];
        else address[key] = item;
      }
    }
    if (Object.keys(address).length > 0) value.address = address as StoreSettings["address"];
  }

  if (body.social !== undefined) {
    if (!body.social || typeof body.social !== "object") return { success: false, fields: { social: ["Invalid social settings."] } };
    const section = body.social as Record<string, unknown>;
    const allowed = ["facebook", "instagram", "tiktok", "youtube", "pinterest", "linkedin", "threads"];
    if (Object.keys(section).some((key) => !allowed.includes(key))) return { success: false, fields: { social: ["Unsupported social setting."] } };
    const social: Partial<StoreSettings["social"]> = {};
    for (const key of allowed as Array<keyof StoreSettings["social"]>) {
      if (section[key] !== undefined) {
        const item = url(section[key]);
        if (item === null) fields[key] = ["Enter a valid HTTP or HTTPS social URL."];
        else social[key] = item;
      }
    }
    if (Object.keys(social).length > 0) value.social = social as StoreSettings["social"];
  }

  if (body.branding !== undefined) {
    if (!body.branding || typeof body.branding !== "object") return { success: false, fields: { branding: ["Invalid branding settings."] } };
    const section = body.branding as Record<string, unknown>;
    const allowed = ["logoUrl", "faviconUrl", "logoAssetId", "faviconAssetId", "primaryColor", "secondaryColor", "accentColor"];
    if (Object.keys(section).some((key) => !allowed.includes(key))) return { success: false, fields: { branding: ["Unsupported branding setting."] } };
    const branding: Partial<StoreSettings["branding"]> = {};
    for (const key of ["logoUrl", "faviconUrl"] as const) {
      if (section[key] !== undefined) {
        const item = url(section[key]);
        if (item === null) fields[key] = ["Enter a valid HTTP or HTTPS image URL."];
        else branding[key] = item;
      }
    }
    for (const key of ["logoAssetId", "faviconAssetId"] as const) {
      if (section[key] !== undefined) {
        if (section[key] !== null && typeof section[key] !== "string") fields[key] = ["Invalid media asset ID."]; 
        else branding[key] = section[key] as string | null;
      }
    }
    for (const key of ["primaryColor", "secondaryColor", "accentColor"] as const) {
      if (section[key] !== undefined) {
        const item = text(section[key], 7);
        if (!item || !HEX_COLOR.test(item)) fields[key] = ["Enter a six-digit hex color, such as #153f34."];
        else branding[key] = item;
      }
    }
    if (Object.keys(branding).length > 0) value.branding = branding as StoreSettings["branding"];
  }

  if (body.preferences !== undefined) {
    if (!body.preferences || typeof body.preferences !== "object") return { success: false, fields: { preferences: ["Invalid preferences."] } };
    const section = body.preferences as Record<string, unknown>;
    const allowed = ["defaultLanguage", "urduAvailable", "rtlSupport", "currencyDisplay", "deliveryCharge", "freeShippingMinimum"];
    if (Object.keys(section).some((key) => !allowed.includes(key))) return { success: false, fields: { preferences: ["Unsupported preference setting."] } };
    const preferences: Partial<StoreSettings["preferences"]> = {};
    if (section.defaultLanguage !== undefined) {
      const item = text(section.defaultLanguage, 50);
      if (!item) fields.defaultLanguage = ["Enter a default language."];
      else preferences.defaultLanguage = item;
    }
    for (const key of ["urduAvailable", "rtlSupport"] as const) {
      if (section[key] !== undefined) {
        if (typeof section[key] !== "boolean") fields[key] = ["This setting must be true or false."];
        else preferences[key] = section[key];
      }
    }
    if (section.currencyDisplay !== undefined) {
      const item = text(section.currencyDisplay, 20);
      if (!item) fields.currencyDisplay = ["Enter the currency display format."];
      else preferences.currencyDisplay = item;
    }
    if (section.deliveryCharge !== undefined) {
      if (typeof section.deliveryCharge !== "number" || !Number.isFinite(section.deliveryCharge) || section.deliveryCharge < 0) {
        fields.deliveryCharge = ["Delivery charge must be zero or a positive amount."];
      } else {
        preferences.deliveryCharge = Math.round(section.deliveryCharge * 100) / 100;
      }
    }
    if (section.freeShippingMinimum !== undefined) {
      if (section.freeShippingMinimum !== null &&
        (typeof section.freeShippingMinimum !== "number" || !Number.isFinite(section.freeShippingMinimum) || section.freeShippingMinimum < 0)) {
        fields.freeShippingMinimum = ["Free shipping minimum must be null or zero or a positive amount."];
      } else {
        preferences.freeShippingMinimum = section.freeShippingMinimum as number | null;
      }
    }
    if (Object.keys(preferences).length > 0) value.preferences = preferences as StoreSettings["preferences"];
  }

  if (body.seo !== undefined) {
    if (!body.seo || typeof body.seo !== "object") return { success: false, fields: { seo: ["Invalid SEO settings."] } };
    const section = body.seo as Record<string, unknown>;
    const allowed = ["title", "description", "keywords", "socialImageUrl", "socialImageAssetId"];
    if (Object.keys(section).some((key) => !allowed.includes(key))) return { success: false, fields: { seo: ["Unsupported SEO setting."] } };
    const seo: Partial<StoreSettings["seo"]> = {};
    for (const key of ["title", "keywords"] as const) {
      if (section[key] !== undefined) {
        const item = text(section[key], 200);
        if (item === null) fields[key] = ["Enter a valid value under 200 characters."];
        else seo[key] = item;
      }
    }
    if (section.description !== undefined) {
      const item = text(section.description, 320);
      if (item === null) fields.description = ["Enter a meta description under 320 characters."];
      else seo.description = item;
    }
    if (section.socialImageUrl !== undefined) {
      const item = url(section.socialImageUrl);
      if (item === null) fields.socialImageUrl = ["Enter a valid HTTP or HTTPS image URL."];
      else seo.socialImageUrl = item;
    }
    if (section.socialImageAssetId !== undefined) {
      if (section.socialImageAssetId !== null && typeof section.socialImageAssetId !== "string") fields.socialImageAssetId = ["Invalid media asset ID."];
      else seo.socialImageAssetId = section.socialImageAssetId as string | null;
    }
    if (Object.keys(seo).length > 0) value.seo = seo as StoreSettings["seo"];
  }

  return Object.keys(fields).length > 0
    ? { success: false, fields }
    : { success: true, fields: {}, value };
}
