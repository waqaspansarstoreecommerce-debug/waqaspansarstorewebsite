"use client";

import { useEffect, useState } from "react";
import { firebaseAuth } from "@/lib/firebase/firebase";
import type { StoreSettings } from "@/types/store-settings";
import { AdminMediaPicker, type MediaSelection } from "@/components/admin/admin-media-picker";

export function AdminStoreSettings() {
  const [settings, setSettings] = useState<StoreSettings | null>(null);
  const [initialSettings, setInitialSettings] = useState<StoreSettings | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [fields, setFields] = useState<Record<string, string[]>>({});
  const [message, setMessage] = useState("");
  const [imagePicker, setImagePicker] = useState<"logo" | "favicon" | "social" | null>(null);
  const [logoAsset, setLogoAsset] = useState<MediaSelection | null>(null);
  const [faviconAsset, setFaviconAsset] = useState<MediaSelection | null>(null);
  const [socialAsset, setSocialAsset] = useState<MediaSelection | null>(null);

  async function getToken() {
    const user = firebaseAuth.currentUser;
    if (!user) throw new Error("Administrator authentication is required.");
    return user.getIdToken();
  }

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      setError("");
      try {
        const token = await getToken();
        const response = await fetch("/api/admin/settings", { headers: { Authorization: `Bearer ${token}` }, cache: "no-store" });
        const result = await response.json() as { settings?: StoreSettings; error?: string };
        if (!response.ok) throw new Error(result.error || "Unable to load store settings.");
        if (active && result.settings) {
          setSettings(result.settings);
          setInitialSettings(structuredClone(result.settings));
        }
      } catch (caught) {
        if (active) setError(caught instanceof Error ? caught.message : "Unable to load store settings.");
      } finally {
        if (active) setLoading(false);
      }
    }
    void load();
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (!settings || !initialSettings) return;
    const dirty = JSON.stringify(settings) !== JSON.stringify(initialSettings);
    if (!dirty) return;
    const protect = (event: BeforeUnloadEvent) => { event.preventDefault(); };
    window.addEventListener("beforeunload", protect);
    return () => window.removeEventListener("beforeunload", protect);
  }, [settings, initialSettings]);

  function setSection<K extends keyof StoreSettings, F extends keyof StoreSettings[K]>(section: K, field: F, value: StoreSettings[K][F]) {
    setSettings((current) => current ? ({ ...current, [section]: { ...current[section], [field]: value } }) : current);
    setFields((current) => {
      const next = { ...current };
      delete next[String(field)];
      delete next[String(section)];
      return next;
    });
    setError("");
    setMessage("");
  }

  async function save() {
    if (!settings || !initialSettings || saving) return;
    setSaving(true);
    setError("");
    setFields({});
    setMessage("");
    try {
      const token = await getToken();
      const branding: Partial<StoreSettings["branding"]> = {
        logoUrl: logoAsset?.secureUrl || settings.branding.logoUrl,
        faviconUrl: faviconAsset?.secureUrl || settings.branding.faviconUrl,
        primaryColor: settings.branding.primaryColor,
        secondaryColor: settings.branding.secondaryColor,
        accentColor: settings.branding.accentColor,
      };
      if (logoAsset) branding.logoAssetId = logoAsset.assetId;
      else if (settings.branding.logoUrl !== initialSettings.branding.logoUrl) branding.logoAssetId = null;
      if (faviconAsset) branding.faviconAssetId = faviconAsset.assetId;
      else if (settings.branding.faviconUrl !== initialSettings.branding.faviconUrl) branding.faviconAssetId = null;

      const seo: Partial<StoreSettings["seo"]> = {
        title: settings.seo.title,
        description: settings.seo.description,
        keywords: settings.seo.keywords,
        socialImageUrl: socialAsset?.secureUrl || settings.seo.socialImageUrl,
      };
      if (socialAsset) seo.socialImageAssetId = socialAsset.assetId;
      else if (settings.seo.socialImageUrl !== initialSettings.seo.socialImageUrl) seo.socialImageAssetId = null;

      const response = await fetch("/api/admin/settings", {
        method: "PUT",
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
        body: JSON.stringify({
          general: {
            storeDescription: settings.general.storeDescription,
            websiteUrl: settings.general.websiteUrl,
            defaultLanguage: settings.general.defaultLanguage,
          },
          contact: settings.contact,
          address: settings.address,
          social: settings.social,
          branding,
          preferences: {
            defaultLanguage: settings.preferences.defaultLanguage,
            urduAvailable: settings.preferences.urduAvailable,
            rtlSupport: settings.preferences.rtlSupport,
            currencyDisplay: settings.preferences.currencyDisplay,
            deliveryCharge: settings.preferences.deliveryCharge,
            freeShippingMinimum: settings.preferences.freeShippingMinimum,
          },
          seo,
        }),
      });
      const result = await response.json() as { success?: boolean; settings?: StoreSettings; error?: string; fields?: Record<string, string[]> };
      if (!response.ok || !result.success) {
        if (result.fields) setFields(result.fields);
        throw new Error(result.error || "Unable to save store settings.");
      }
      setFields({});
      setSettings(result.settings || settings);
      setInitialSettings(structuredClone(result.settings || settings));
      setMessage("Store settings saved successfully.");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Unable to save store settings.");
    } finally {
      setSaving(false);
    }
  }

  const fieldProps = (field: string, className: string) => ({
    className: `${className} ${fields[field]?.length ? "!border-[var(--brand-danger)] !ring-1 !ring-[var(--brand-danger)]" : ""}`,
    "aria-invalid": Boolean(fields[field]?.length),
    "aria-describedby": fields[field]?.length ? `store-settings-error-${field}` : undefined,
  });
  const fieldError = (field: string) => fields[field]?.[0] || "";
  const fieldErrorMessage = (field: string) => fieldError(field)
    ? <span id={`store-settings-error-${field}`} className="mt-1 block text-xs font-semibold text-[var(--brand-danger)]" role="alert">{fieldError(field)}</span>
    : null;
  const fieldLabels: Record<string, string> = {
    general: "General Store Information",
    contact: "Contact Information",
    address: "Store Address",
    social: "Social Media Links",
    branding: "Store Branding",
    preferences: "Store Preferences",
    seo: "SEO Defaults",
    storeDescription: "Store Description",
    websiteUrl: "Website URL",
    defaultLanguage: "Default Language",
    businessPhone: "Business Phone",
    whatsappNumber: "WhatsApp Number",
    businessEmail: "Business Email",
    contactPageEmail: "Contact Page Email",
    shopNumber: "Shop Number",
    market: "Market",
    area: "Area",
    city: "City",
    country: "Country",
    facebook: "Facebook",
    instagram: "Instagram",
    tiktok: "TikTok",
    youtube: "YouTube",
    pinterest: "Pinterest",
    linkedin: "LinkedIn",
    threads: "Threads",
    logoUrl: "Logo URL",
    faviconUrl: "Favicon URL",
    primaryColor: "Primary color",
    secondaryColor: "Secondary color",
    accentColor: "Accent color",
    urduAvailable: "Urdu availability",
    rtlSupport: "RTL support",
    currencyDisplay: "Currency display",
    deliveryCharge: "COD delivery charge",
    freeShippingMinimum: "Free shipping minimum",
    title: "Default SEO title",
    description: "Meta description",
    keywords: "Default keywords",
    socialImageUrl: "Social sharing image URL",
  };
  const sectionClass = "rounded-xl border border-sage-light bg-white p-5";

  if (loading) return <p className="text-sm text-muted" role="status">Loading store settings...</p>;
  if (error && !settings) return <p className="rounded-lg border border-sage-light bg-white p-5 text-sm text-[var(--brand-danger)]" role="alert">{error}</p>;
  if (!settings) return <p className="text-sm text-muted">Store settings unavailable.</p>;

  return (
    <div>
      <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div><p className="text-sm font-bold uppercase tracking-[0.18em] text-gold">Administration</p><h1 className="mt-2 text-3xl font-bold text-forest">Store Settings</h1></div>
        <button type="button" onClick={() => void save()} disabled={saving} className="h-11 rounded-lg bg-forest px-5 text-sm font-bold text-white disabled:opacity-50">{saving ? "Saving..." : "Save Settings"}</button>
      </header>

      {message ? <p className="mt-4 rounded-lg border border-sage-light bg-white p-4 text-sm text-forest" role="status">{message}</p> : null}
      {error ? <p className="mt-4 rounded-lg border border-sage-light bg-white p-4 text-sm text-[var(--brand-danger)]" role="alert">{error}</p> : null}
      {Object.keys(fields).length > 0 ? (
        <section className="mt-4 rounded-lg border border-[var(--brand-danger)] bg-white p-4 text-sm text-[var(--brand-danger)]" role="alert" aria-labelledby="settings-validation-title">
          <h2 id="settings-validation-title" className="font-bold">Please correct these settings:</h2>
          <ul className="mt-2 list-inside list-disc space-y-1">
            {Object.entries(fields).map(([field, messages]) => (
              <li key={field}><span className="font-semibold">{fieldLabels[field] || field}</span>: {messages.join(" ")}</li>
            ))}
          </ul>
        </section>
      ) : null}

      <div className="mt-6 grid gap-5 lg:grid-cols-2">
        <section className={sectionClass}>
          <h2 className="text-lg font-bold text-forest">General Store Information</h2>
          <div className="mt-4 grid gap-4">
            <label className="text-sm font-semibold">Store Name<input className="mt-2 h-11 w-full rounded-lg border border-sage bg-white px-3 text-sm text-charcoal" value={settings.general.storeName} readOnly /></label>
            <label className="text-sm font-semibold">Store Description<textarea {...fieldProps("storeDescription", "mt-2 min-h-24 w-full rounded-lg border border-sage px-3 py-2 text-sm")} value={settings.general.storeDescription} onChange={(event) => setSection("general", "storeDescription", event.target.value)} />{fieldErrorMessage("storeDescription")}</label>
            <label className="text-sm font-semibold">Website URL<input type="url" {...fieldProps("websiteUrl", "mt-2 h-11 w-full rounded-lg border border-sage bg-white px-3 text-sm text-charcoal")} value={settings.general.websiteUrl} onChange={(event) => setSection("general", "websiteUrl", event.target.value)} />{fieldErrorMessage("websiteUrl")}</label>
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="text-sm font-semibold">Default Language<input {...fieldProps("defaultLanguage", "mt-2 h-11 w-full rounded-lg border border-sage bg-white px-3 text-sm text-charcoal")} value={settings.general.defaultLanguage} onChange={(event) => setSection("general", "defaultLanguage", event.target.value)} />{fieldErrorMessage("defaultLanguage")}</label>
              <label className="text-sm font-semibold">Currency<input className="mt-2 h-11 w-full rounded-lg border border-sage bg-white px-3 text-sm text-charcoal" value={settings.general.currency} readOnly /></label>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="text-sm font-semibold">Country<input className="mt-2 h-11 w-full rounded-lg border border-sage bg-white px-3 text-sm text-charcoal" value={settings.general.country} readOnly /></label>
              <label className="text-sm font-semibold">Timezone<input className="mt-2 h-11 w-full rounded-lg border border-sage bg-white px-3 text-sm text-charcoal" value={settings.general.timezone} readOnly /></label>
            </div>
          </div>
        </section>

        <section className={sectionClass}>
          <h2 className="text-lg font-bold text-forest">Contact Information</h2>
          <div className="mt-4 grid gap-4">
            <label className="text-sm font-semibold">Business Phone<input {...fieldProps("businessPhone", "mt-2 h-11 w-full rounded-lg border border-sage bg-white px-3 text-sm text-charcoal")} value={settings.contact.businessPhone} onChange={(event) => setSection("contact", "businessPhone", event.target.value)} />{fieldErrorMessage("businessPhone")}</label>
            <label className="text-sm font-semibold">WhatsApp Number<input {...fieldProps("whatsappNumber", "mt-2 h-11 w-full rounded-lg border border-sage bg-white px-3 text-sm text-charcoal")} value={settings.contact.whatsappNumber} onChange={(event) => setSection("contact", "whatsappNumber", event.target.value)} />{fieldErrorMessage("whatsappNumber")}</label>
            <label className="text-sm font-semibold">Business Email<input type="email" {...fieldProps("businessEmail", "mt-2 h-11 w-full rounded-lg border border-sage bg-white px-3 text-sm text-charcoal")} value={settings.contact.businessEmail} onChange={(event) => setSection("contact", "businessEmail", event.target.value)} />{fieldErrorMessage("businessEmail")}</label>
            <label className="text-sm font-semibold">Contact Page Email<input type="email" {...fieldProps("contactPageEmail", "mt-2 h-11 w-full rounded-lg border border-sage bg-white px-3 text-sm text-charcoal")} value={settings.contact.contactPageEmail} onChange={(event) => setSection("contact", "contactPageEmail", event.target.value)} />{fieldErrorMessage("contactPageEmail")}</label>
          </div>
        </section>

        <section className={sectionClass}>
          <h2 className="text-lg font-bold text-forest">Store Address</h2>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <label className="text-sm font-semibold">Shop Number<input {...fieldProps("shopNumber", "mt-2 h-11 w-full rounded-lg border border-sage bg-white px-3 text-sm text-charcoal")} value={settings.address.shopNumber} onChange={(event) => setSection("address", "shopNumber", event.target.value)} />{fieldErrorMessage("shopNumber")}</label>
            <label className="text-sm font-semibold">Market<input {...fieldProps("market", "mt-2 h-11 w-full rounded-lg border border-sage bg-white px-3 text-sm text-charcoal")} value={settings.address.market} onChange={(event) => setSection("address", "market", event.target.value)} />{fieldErrorMessage("market")}</label>
            <label className="text-sm font-semibold">Area<input {...fieldProps("area", "mt-2 h-11 w-full rounded-lg border border-sage bg-white px-3 text-sm text-charcoal")} value={settings.address.area} onChange={(event) => setSection("address", "area", event.target.value)} />{fieldErrorMessage("area")}</label>
            <label className="text-sm font-semibold">City<input {...fieldProps("city", "mt-2 h-11 w-full rounded-lg border border-sage bg-white px-3 text-sm text-charcoal")} value={settings.address.city} onChange={(event) => setSection("address", "city", event.target.value)} />{fieldErrorMessage("city")}</label>
            <label className="text-sm font-semibold sm:col-span-2">Country<input {...fieldProps("country", "mt-2 h-11 w-full rounded-lg border border-sage bg-white px-3 text-sm text-charcoal")} value={settings.address.country} onChange={(event) => setSection("address", "country", event.target.value)} />{fieldErrorMessage("country")}</label>
          </div>
        </section>

        <section className={sectionClass}>
          <h2 className="text-lg font-bold text-forest">Social Media Links</h2>
          <div className="mt-4 grid gap-3">
            {(["facebook", "instagram", "tiktok", "youtube", "pinterest", "linkedin", "threads"] as const).map((key) => (
              <label key={key} className="text-sm font-semibold capitalize">{key}
                <input type="url" {...fieldProps(key, "mt-1 h-11 w-full rounded-lg border border-sage bg-white px-3 text-sm text-charcoal")} value={settings.social[key]} onChange={(event) => setSection("social", key, event.target.value)} />
                {fieldErrorMessage(key)}
              </label>
            ))}
          </div>
        </section>

        <section className={sectionClass}>
          <h2 className="text-lg font-bold text-forest">Store Branding</h2>
          <div className="mt-4 grid gap-4">
            <label className="text-sm font-semibold">Logo URL<input type="url" {...fieldProps("logoUrl", "mt-2 h-11 w-full rounded-lg border border-sage bg-white px-3 text-sm text-charcoal")} value={settings.branding.logoUrl} onChange={(event) => setSection("branding", "logoUrl", event.target.value)} />{fieldErrorMessage("logoUrl")}</label>
            <button type="button" onClick={() => setImagePicker("logo")} className="h-10 rounded-lg border border-forest text-sm font-bold text-forest">Choose Logo Image</button>
            <label className="text-sm font-semibold">Favicon URL<input type="url" {...fieldProps("faviconUrl", "mt-2 h-11 w-full rounded-lg border border-sage bg-white px-3 text-sm text-charcoal")} value={settings.branding.faviconUrl} onChange={(event) => setSection("branding", "faviconUrl", event.target.value)} />{fieldErrorMessage("faviconUrl")}</label>
            <button type="button" onClick={() => setImagePicker("favicon")} className="h-10 rounded-lg border border-forest text-sm font-bold text-forest">Choose Favicon Image</button>
            <div className="grid gap-3 sm:grid-cols-3">
              <label className="text-sm font-semibold">Primary<input type="color" {...fieldProps("primaryColor", "mt-2 h-11 w-full rounded-lg border border-sage bg-white p-1")} value={settings.branding.primaryColor} onChange={(event) => setSection("branding", "primaryColor", event.target.value)} />{fieldErrorMessage("primaryColor")}</label>
              <label className="text-sm font-semibold">Secondary<input type="color" {...fieldProps("secondaryColor", "mt-2 h-11 w-full rounded-lg border border-sage bg-white p-1")} value={settings.branding.secondaryColor} onChange={(event) => setSection("branding", "secondaryColor", event.target.value)} />{fieldErrorMessage("secondaryColor")}</label>
              <label className="text-sm font-semibold">Accent<input type="color" {...fieldProps("accentColor", "mt-2 h-11 w-full rounded-lg border border-sage bg-white p-1")} value={settings.branding.accentColor} onChange={(event) => setSection("branding", "accentColor", event.target.value)} />{fieldErrorMessage("accentColor")}</label>
            </div>
          </div>
        </section>

        <section className={sectionClass}>
          <h2 className="text-lg font-bold text-forest">Store Preferences</h2>
          <div className="mt-4 grid gap-4">
            <label className="text-sm font-semibold">Default Language<input {...fieldProps("defaultLanguage", "mt-2 h-11 w-full rounded-lg border border-sage bg-white px-3 text-sm text-charcoal")} value={settings.preferences.defaultLanguage} onChange={(event) => setSection("preferences", "defaultLanguage", event.target.value)} />{fieldErrorMessage("defaultLanguage")}</label>
            <label className="flex items-center justify-between gap-3 rounded-lg border border-sage-light px-3 py-3 text-sm font-semibold"><span>Urdu availability</span><input type="checkbox" aria-invalid={Boolean(fields.urduAvailable?.length)} checked={settings.preferences.urduAvailable} onChange={(event) => setSection("preferences", "urduAvailable", event.target.checked)} /></label>
            {fieldErrorMessage("urduAvailable")}
            <label className="flex items-center justify-between gap-3 rounded-lg border border-sage-light px-3 py-3 text-sm font-semibold"><span>RTL support</span><input type="checkbox" aria-invalid={Boolean(fields.rtlSupport?.length)} checked={settings.preferences.rtlSupport} onChange={(event) => setSection("preferences", "rtlSupport", event.target.checked)} /></label>
            {fieldErrorMessage("rtlSupport")}
            <label className="text-sm font-semibold">Currency Display<input {...fieldProps("currencyDisplay", "mt-2 h-11 w-full rounded-lg border border-sage bg-white px-3 text-sm text-charcoal")} value={settings.preferences.currencyDisplay} onChange={(event) => setSection("preferences", "currencyDisplay", event.target.value)} />{fieldErrorMessage("currencyDisplay")}</label>
            <label className="text-sm font-semibold">COD Delivery Charge (PKR)<input type="number" min="0" step="0.01" {...fieldProps("deliveryCharge", "mt-2 h-11 w-full rounded-lg border border-sage bg-white px-3 text-sm text-charcoal")} value={settings.preferences.deliveryCharge} onChange={(event) => setSection("preferences", "deliveryCharge", Number(event.target.value))} />{fieldErrorMessage("deliveryCharge")}</label>
            <label className="text-sm font-semibold">Free Shipping Minimum (PKR, blank for disabled)<input type="number" min="0" step="0.01" {...fieldProps("freeShippingMinimum", "mt-2 h-11 w-full rounded-lg border border-sage bg-white px-3 text-sm text-charcoal")} value={settings.preferences.freeShippingMinimum ?? ""} onChange={(event) => setSection("preferences", "freeShippingMinimum", event.target.value === "" ? null : Number(event.target.value))} />{fieldErrorMessage("freeShippingMinimum")}</label>
            <label className="text-sm font-semibold">Timezone<input className="mt-2 h-11 w-full rounded-lg border border-sage bg-white px-3 text-sm text-charcoal" value={settings.preferences.timezone} readOnly /></label>
          </div>
        </section>

        <section className={`${sectionClass} lg:col-span-2`}>
          <h2 className="text-lg font-bold text-forest">SEO Defaults</h2>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <button type="button" onClick={() => setImagePicker("social")} className="h-11 rounded-lg border border-forest text-sm font-bold text-forest sm:col-span-2">Choose Social Sharing Image</button>
            <label className="text-sm font-semibold">Default SEO Title<input {...fieldProps("title", "mt-2 h-11 w-full rounded-lg border border-sage bg-white px-3 text-sm text-charcoal")} value={settings.seo.title} onChange={(event) => setSection("seo", "title", event.target.value)} />{fieldErrorMessage("title")}</label>
            <label className="text-sm font-semibold">Social Sharing Image URL<input type="url" {...fieldProps("socialImageUrl", "mt-2 h-11 w-full rounded-lg border border-sage bg-white px-3 text-sm text-charcoal")} value={settings.seo.socialImageUrl} onChange={(event) => setSection("seo", "socialImageUrl", event.target.value)} />{fieldErrorMessage("socialImageUrl")}</label>
            <label className="text-sm font-semibold sm:col-span-2">Default Meta Description<textarea {...fieldProps("description", "mt-2 min-h-24 w-full rounded-lg border border-sage px-3 py-2 text-sm")} value={settings.seo.description} onChange={(event) => setSection("seo", "description", event.target.value)} />{fieldErrorMessage("description")}</label>
            <label className="text-sm font-semibold sm:col-span-2">Default Keywords<textarea {...fieldProps("keywords", "mt-2 min-h-20 w-full rounded-lg border border-sage px-3 py-2 text-sm")} value={settings.seo.keywords} onChange={(event) => setSection("seo", "keywords", event.target.value)} />{fieldErrorMessage("keywords")}</label>
          </div>
        </section>
      </div>

      <AdminMediaPicker open={imagePicker !== null} title="Select Store Image" resourceType="image" onClose={() => setImagePicker(null)} onSelect={(asset) => { if (imagePicker === "logo") { setLogoAsset(asset); setSection("branding", "logoUrl", asset.secureUrl); } else if (imagePicker === "favicon") { setFaviconAsset(asset); setSection("branding", "faviconUrl", asset.secureUrl); } else if (imagePicker === "social") { setSocialAsset(asset); setSection("seo", "socialImageUrl", asset.secureUrl); } }} />
    </div>
  );
}
