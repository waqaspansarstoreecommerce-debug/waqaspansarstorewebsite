"use client";

import { useEffect, useState, type FormEvent } from "react";
import { firebaseAuth } from "@/lib/firebase/firebase";
import { AdminMediaPicker, type MediaSelection } from "@/components/admin/admin-media-picker";

interface Campaign { id: string; identifier: string; name: string; campaignType: string; publicHeadline: string; startAt: string; endAt: string; status: string; priority: number }
interface Banner { id: string; title: string; subtitle: string; imageUrl: string; desktopImageUrl: string; mobileImageUrl: string; ctaText: string; ctaUrl: string; displayOrder: number; startAt: string; endAt: string; status: string; campaignId: string | null }

export function AdminPromotions() {
  const [tab, setTab] = useState<"campaigns" | "banners">("campaigns");
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [banners, setBanners] = useState<Banner[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const [campaignSearch, setCampaignSearch] = useState("");
  const [campaignStatus, setCampaignStatus] = useState("all");
  const [campaignType, setCampaignType] = useState("all");
  const [bannerStatus, setBannerStatus] = useState("all");
  const [showCampaignForm, setShowCampaignForm] = useState(false);
  const [showBannerForm, setShowBannerForm] = useState(false);
  const [selectedCampaign, setSelectedCampaign] = useState<Campaign | null>(null);
  const [selectedBanner, setSelectedBanner] = useState<Banner | null>(null);

  async function getToken() { const user = firebaseAuth.currentUser; if (!user) throw new Error("Administrator authentication is required."); return user.getIdToken(); }

  async function loadCampaigns() {
    const token = await getToken();
    const params = new URLSearchParams({ search: campaignSearch, status: campaignStatus, type: campaignType, limit: "100" });
    const response = await fetch(`/api/admin/promotions?${params.toString()}`, { headers: { Authorization: `Bearer ${token}` }, cache: "no-store" });
    const result = await response.json() as { campaigns?: Campaign[]; error?: string };
    if (!response.ok) throw new Error(result.error || "Unable to load campaigns.");
    setCampaigns(result.campaigns || []);
  }

  async function loadBanners() {
    const token = await getToken();
    const params = new URLSearchParams({ status: bannerStatus, limit: "100" });
    const response = await fetch(`/api/admin/banners?${params.toString()}`, { headers: { Authorization: `Bearer ${token}` }, cache: "no-store" });
    const result = await response.json() as { banners?: Banner[]; error?: string };
    if (!response.ok) throw new Error(result.error || "Unable to load banners.");
    setBanners(result.banners || []);
  }

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true); setError("");
      try { await Promise.all([loadCampaigns(), loadBanners()]); } catch (caught) { if (active) setError(caught instanceof Error ? caught.message : "Unable to load promotions."); } finally { if (active) setLoading(false); }
    }
    void load();
    return () => { active = false; };
  }, [campaignSearch, campaignStatus, campaignType, bannerStatus]);

  async function openCampaign(campaignId: string) {
    setError("");
    try { const token = await getToken(); const response = await fetch(`/api/admin/promotions/${campaignId}`, { headers: { Authorization: `Bearer ${token}` }, cache: "no-store" }); const result = await response.json() as { campaign?: Campaign; error?: string }; if (!response.ok) throw new Error(result.error || "Unable to load campaign."); setSelectedCampaign(result.campaign || null); } catch (caught) { setError(caught instanceof Error ? caught.message : "Unable to load campaign."); }
  }

  async function openBanner(bannerId: string) {
    setError("");
    try { const token = await getToken(); const response = await fetch(`/api/admin/banners/${bannerId}`, { headers: { Authorization: `Bearer ${token}` }, cache: "no-store" }); const result = await response.json() as { banner?: Banner; error?: string }; if (!response.ok) throw new Error(result.error || "Unable to load banner."); setSelectedBanner(result.banner || null); } catch (caught) { setError(caught instanceof Error ? caught.message : "Unable to load banner."); }
  }

  async function saveCampaign(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setError(""); setMessage("");
    const form = new FormData(event.currentTarget);
    try {
      const token = await getToken();
      const payload = { identifier: String(form.get("identifier") || ""), name: String(form.get("name") || ""), internalDescription: String(form.get("internalDescription") || ""), publicHeadline: String(form.get("publicHeadline") || ""), publicDescription: String(form.get("publicDescription") || ""), campaignType: String(form.get("campaignType") || "banner"), startAt: String(form.get("startAt") || ""), endAt: String(form.get("endAt") || ""), status: String(form.get("status") || "draft"), targetProductIds: [], targetCategoryIds: [], priority: Number(form.get("priority") || 0), destinationUrl: String(form.get("destinationUrl") || ""), couponId: String(form.get("couponId") || "").trim() || null };
      const response = await fetch("/api/admin/promotions", { method: "POST", headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" }, body: JSON.stringify(payload) });
      const result = await response.json() as { success?: boolean; error?: string; fields?: Record<string, string[]> };
      if (!response.ok || !result.success) throw new Error(result.error || "Unable to create campaign.");
      setMessage("Campaign created."); setShowCampaignForm(false); await loadCampaigns();
    } catch (caught) { setError(caught instanceof Error ? caught.message : "Unable to create campaign."); }
  }

  const inputClass = "h-11 w-full rounded-lg border border-sage px-3 text-sm";

  return <div>
    <header><p className="text-sm font-bold uppercase tracking-[0.18em] text-gold">Marketing</p><h1 className="mt-2 text-3xl font-bold text-forest">Promotions</h1></header>
    <div className="mt-6 flex gap-2"><button type="button" onClick={() => setTab("campaigns")} className={`h-10 rounded-lg px-4 text-sm font-bold ${tab === "campaigns" ? "bg-forest text-white" : "border border-sage text-forest"}`}>Campaigns</button><button type="button" onClick={() => setTab("banners")} className={`h-10 rounded-lg px-4 text-sm font-bold ${tab === "banners" ? "bg-forest text-white" : "border border-sage text-forest"}`}>Banners</button></div>
    {message ? <p className="mt-4 rounded-lg border border-sage-light bg-white p-4 text-sm text-forest" role="status">{message}</p> : null}{error ? <p className="mt-4 rounded-lg border border-sage-light bg-white p-4 text-sm text-[var(--brand-danger)]" role="alert">{error}</p> : null}

    {tab === "campaigns" ? <div className="mt-6"><div className="flex flex-col gap-3 md:flex-row md:items-end"><input value={campaignSearch} onChange={(event) => setCampaignSearch(event.target.value)} placeholder="Search campaign name" className={`${inputClass} md:max-w-sm`} /><select value={campaignStatus} onChange={(event) => setCampaignStatus(event.target.value)} className={`${inputClass} md:w-44`}><option value="all">All Statuses</option><option value="draft">Draft</option><option value="scheduled">Scheduled</option><option value="active">Active</option><option value="paused">Paused</option><option value="completed">Completed</option></select><select value={campaignType} onChange={(event) => setCampaignType(event.target.value)} className={`${inputClass} md:w-44`}><option value="all">All Types</option><option value="banner">Banner</option><option value="discount">Discount</option><option value="seasonal">Seasonal</option><option value="product">Product</option><option value="category">Category</option></select><button type="button" onClick={() => setShowCampaignForm((value) => !value)} className="h-11 rounded-lg bg-forest px-4 text-sm font-bold text-white">New Campaign</button></div>
      {showCampaignForm ? <form onSubmit={saveCampaign} className="mt-5 grid gap-4 rounded-xl border border-sage-light bg-white p-5 md:grid-cols-2"><label className="text-sm font-semibold">Identifier<input name="identifier" required className={`${inputClass} mt-2`} /></label><label className="text-sm font-semibold">Campaign Name<input name="name" required className={`${inputClass} mt-2`} /></label><label className="text-sm font-semibold md:col-span-2">Internal Description<textarea name="internalDescription" className="mt-2 min-h-20 w-full rounded-lg border border-sage px-3 py-2 text-sm" /></label><label className="text-sm font-semibold">Public Headline<input name="publicHeadline" required className={`${inputClass} mt-2`} /></label><label className="text-sm font-semibold">Public Description<input name="publicDescription" className={`${inputClass} mt-2`} /></label><label className="text-sm font-semibold">Campaign Type<select name="campaignType" className={`${inputClass} mt-2`}><option value="banner">Banner</option><option value="discount">Discount</option><option value="seasonal">Seasonal</option><option value="product">Product</option><option value="category">Category</option></select></label><label className="text-sm font-semibold">Status<select name="status" className={`${inputClass} mt-2`}><option value="draft">Draft</option><option value="scheduled">Scheduled</option><option value="active">Active</option><option value="paused">Paused</option><option value="completed">Completed</option></select></label><label className="text-sm font-semibold">Start Date/Time<input name="startAt" type="datetime-local" required className={`${inputClass} mt-2`} /></label><label className="text-sm font-semibold">End Date/Time<input name="endAt" type="datetime-local" required className={`${inputClass} mt-2`} /></label><label className="text-sm font-semibold">Display Priority<input name="priority" type="number" min="0" max="100" defaultValue="0" className={`${inputClass} mt-2`} /></label><label className="text-sm font-semibold">Destination URL<input name="destinationUrl" className={`${inputClass} mt-2`} /></label><label className="text-sm font-semibold">Coupon ID (optional)<input name="couponId" className={`${inputClass} mt-2`} /></label><button type="submit" className="h-11 rounded-lg bg-forest px-5 text-sm font-bold text-white md:col-span-2">Create Campaign</button></form> : null}
      {loading ? <p className="mt-5 text-sm text-muted" role="status">Loading campaigns...</p> : campaigns.length === 0 ? <p className="mt-5 rounded-xl border border-sage-light bg-white p-8 text-center text-sm text-muted">No actual campaigns found.</p> : <div className="mt-5 grid gap-3">{campaigns.map((campaign) => <article key={campaign.id} className="rounded-xl border border-sage-light bg-white p-5"><button type="button" onClick={() => void openCampaign(campaign.id)} className="w-full text-left"><p className="font-bold text-forest">{campaign.name}</p><p className="mt-1 text-sm text-muted">{campaign.publicHeadline}</p><p className="mt-2 text-xs text-muted">{campaign.campaignType} - {campaign.status} - Priority {campaign.priority}</p></button></article>)}</div>}
      {selectedCampaign ? <p className="mt-4 rounded-xl border border-sage-light bg-white p-4 text-sm">Selected campaign: <strong>{selectedCampaign.name}</strong>. Full campaign detail can be accessed through the campaign API.</p> : null}
    </div> : <div className="mt-6"><div className="flex items-end gap-3"><select value={bannerStatus} onChange={(event) => setBannerStatus(event.target.value)} className={`${inputClass} max-w-xs`}><option value="all">All Banner Statuses</option><option value="active">Active</option><option value="inactive">Inactive</option></select><button type="button" onClick={() => setShowBannerForm((value) => !value)} className="h-11 rounded-lg bg-forest px-4 text-sm font-bold text-white">New Banner</button></div>
      {showBannerForm ? <BannerForm onSaved={() => void loadBanners()} /> : null}
      {loading ? <p className="mt-5 text-sm text-muted" role="status">Loading banners...</p> : banners.length === 0 ? <p className="mt-5 rounded-xl border border-sage-light bg-white p-8 text-center text-sm text-muted">No actual banners found.</p> : <div className="mt-5 grid gap-3">{banners.map((banner) => <article key={banner.id} className="rounded-xl border border-sage-light bg-white p-5"><button type="button" onClick={() => void openBanner(banner.id)} className="w-full text-left"><p className="font-bold text-forest">{banner.title}</p><p className="mt-1 text-sm text-muted">{banner.subtitle || "No subtitle"}</p><p className="mt-2 text-xs text-muted">Order {banner.displayOrder} - {banner.status}</p></button></article>)}</div>}
      {selectedBanner ? <p className="mt-4 rounded-xl border border-sage-light bg-white p-4 text-sm">Selected banner: <strong>{selectedBanner.title}</strong>. Full banner detail can be accessed through the banner API.</p> : null}
    </div>}
  </div>;
}

function BannerForm({ onSaved }: { onSaved: () => void }) {
  const [saving, setSaving] = useState(false); const [error, setError] = useState("");
  const [desktopImage, setDesktopImage] = useState<MediaSelection | null>(null);
  const [mobileImage, setMobileImage] = useState<MediaSelection | null>(null);
  const [imagePicker, setImagePicker] = useState<"desktop" | "mobile" | null>(null);
  async function submit(event: FormEvent<HTMLFormElement>) { event.preventDefault(); setSaving(true); setError(""); const form = new FormData(event.currentTarget); try { const user = firebaseAuth.currentUser; if (!user) throw new Error("Administrator authentication is required."); const token = await user.getIdToken(); const payload = { title: String(form.get("title") || ""), subtitle: String(form.get("subtitle") || ""), imageUrl: String(form.get("imageUrl") || ""), desktopImageUrl: desktopImage?.secureUrl || String(form.get("desktopImageUrl") || ""), desktopImageAssetId: desktopImage?.assetId || null, mobileImageAssetId: mobileImage?.assetId || null, mobileImageUrl: mobileImage?.secureUrl || String(form.get("mobileImageUrl") || ""), ctaText: String(form.get("ctaText") || ""), ctaUrl: String(form.get("ctaUrl") || ""), displayOrder: Number(form.get("displayOrder") || 0), startAt: String(form.get("startAt") || ""), endAt: String(form.get("endAt") || ""), status: String(form.get("status") || "inactive"), campaignId: String(form.get("campaignId") || "").trim() || null }; const response = await fetch("/api/admin/banners", { method: "POST", headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" }, body: JSON.stringify(payload) }); const result = await response.json() as { success?: boolean; error?: string }; if (!response.ok || !result.success) throw new Error(result.error || "Unable to create banner."); onSaved(); } catch (caught) { setError(caught instanceof Error ? caught.message : "Unable to create banner."); } finally { setSaving(false); } }
  const inputClass = "h-11 w-full rounded-lg border border-sage px-3 text-sm";
  return <form onSubmit={submit} className="mt-5 grid gap-4 rounded-xl border border-sage-light bg-white p-5 md:grid-cols-2"><label className="text-sm font-semibold">Banner Title<input name="title" required className={`${inputClass} mt-2`} /></label><label className="text-sm font-semibold">Subtitle<input name="subtitle" className={`${inputClass} mt-2`} /></label><label className="text-sm font-semibold">Banner Image URL<input name="imageUrl" required className={`${inputClass} mt-2`} /></label><div className="grid gap-2"><label className="text-sm font-semibold">Desktop Image URL (optional)<input name="desktopImageUrl" className={`${inputClass} mt-2`} /></label><button type="button" onClick={() => setImagePicker("desktop")} className="h-10 rounded-lg border border-forest text-sm font-bold text-forest">Choose Desktop Image</button></div><div className="grid gap-2"><label className="text-sm font-semibold">Mobile Image URL (optional)<input name="mobileImageUrl" className={`${inputClass} mt-2`} /></label><button type="button" onClick={() => setImagePicker("mobile")} className="h-10 rounded-lg border border-forest text-sm font-bold text-forest">Choose Mobile Image</button></div><AdminMediaPicker open={imagePicker !== null} title="Select Banner Image" resourceType="image" onClose={() => setImagePicker(null)} onSelect={(asset) => imagePicker === "desktop" ? setDesktopImage(asset) : setMobileImage(asset)} /><label className="text-sm font-semibold">CTA Text<input name="ctaText" className={`${inputClass} mt-2`} /></label><label className="text-sm font-semibold">CTA URL<input name="ctaUrl" className={`${inputClass} mt-2`} /></label><label className="text-sm font-semibold">Display Order<input name="displayOrder" type="number" min="0" defaultValue="0" className={`${inputClass} mt-2`} /></label><label className="text-sm font-semibold">Start Date/Time<input name="startAt" type="datetime-local" required className={`${inputClass} mt-2`} /></label><label className="text-sm font-semibold">End Date/Time<input name="endAt" type="datetime-local" required className={`${inputClass} mt-2`} /></label><label className="text-sm font-semibold">Status<select name="status" className={`${inputClass} mt-2`}><option value="inactive">Inactive</option><option value="active">Active</option></select></label><label className="text-sm font-semibold">Campaign ID (optional)<input name="campaignId" className={`${inputClass} mt-2`} /></label>{error ? <p className="text-sm text-[var(--brand-danger)] md:col-span-2">{error}</p> : null}<button type="submit" disabled={saving} className="h-11 rounded-lg bg-forest px-5 text-sm font-bold text-white md:col-span-2">{saving ? "Saving..." : "Create Banner"}</button></form>;
}
