import { createHash } from "node:crypto";
import { NextResponse } from "next/server";
import { Timestamp, getFirestore } from "firebase-admin/firestore";
import { getFirebaseAdminApp, isFirebaseAdminConfigured } from "@/lib/firebase/admin";
const SECRET_HASH = "26f841dabd31d055129ae1ff05d3357110471ee6e26cc46bddc84b5607eaa389";

async function upload(folder: string, publicId: string, imageBase64: string): Promise<string> {
  const timestamp = Math.floor(Date.now() / 1000);
  const signature = createHash("sha1").update(`folder=${folder}&public_id=${publicId}&timestamp=${timestamp}${process.env.CLOUDINARY_API_SECRET}`).digest("hex");
  const form = new FormData();
  form.set("file", `data:image/jpeg;base64,${imageBase64}`);
  form.set("api_key", process.env.CLOUDINARY_API_KEY!);
  form.set("timestamp", String(timestamp));
  form.set("folder", folder);
  form.set("public_id", publicId);
  form.set("signature", signature);
  const res = await fetch(`https://api.cloudinary.com/v1_1/${process.env.CLOUDINARY_CLOUD_NAME}/image/upload`, { method: "POST", body: form });
  const data = (await res.json()) as { secure_url?: string; error?: { message?: string } };
  if (!res.ok || !data.secure_url) throw new Error(data.error?.message || `upload ${res.status}`);
  return data.secure_url;
}

export async function POST(request: Request) {
  const secret = request.headers.get("x-seed-secret") || "";
  if (createHash("sha256").update(secret).digest("hex") !== SECRET_HASH) return NextResponse.json({ ok: false }, { status: 401 });
  if (!isFirebaseAdminConfigured() || !process.env.CLOUDINARY_CLOUD_NAME) return NextResponse.json({ ok: false }, { status: 503 });
  const body = (await request.json()) as Record<string, unknown>;
  const firestore = getFirestore(getFirebaseAdminApp());
  try {
    if (body.action === "product") {
      const slug = body.slug as string;
      const images = body.images as string[];
      const suffixes = ["bottle", "bowl", "combo"];
      const urls: string[] = [];
      for (let i = 0; i < images.length; i += 1) urls.push(await upload("waqas-pansar-store/products", `${slug}-${suffixes[i]}`, images[i]));
      await firestore.collection("products").doc(slug).update({ images: urls, updatedAt: Timestamp.now() });
      return NextResponse.json({ ok: true });
    }
    if (body.action === "settings") {
      const heroUrl = await upload("waqas-pansar-store/site", "hero", body.heroBase64 as string);
      const logoUrl = await upload("waqas-pansar-store/site", "logo", body.logoBase64 as string);
      await firestore.collection("storeSettings").doc("main").set({
        general: {
          storeName: "WAQAS PANSAR STORE",
          storeDescription: "WAQAS PANSAR STORE, Shop #128 Babar Market Landhi Karachi. Herbal hair care, jadi bootiyan, herbal seeds, gond, powders, churan, majoon, arq, sharbat aur murabba ki asal pansari dukaan, ab online bhi.",
          websiteUrl: "https://www.waqaspansar.store",
          defaultLanguage: "en",
          currency: "PKR",
          country: "Pakistan",
          timezone: "Asia/Karachi",
        },
        contact: {
          businessPhone: "03257018470",
          whatsappNumber: "03257018470",
          businessEmail: "waqaspansarstore.ecommerce@gmail.com",
          contactPageEmail: "waqaspansarstore.ecommerce@gmail.com",
        },
        address: { shopNumber: "Shop #128", market: "Babar Market", area: "Landhi", city: "Karachi", country: "Pakistan" },
        social: {
          facebook: "https://www.facebook.com/profile.php?id=61582018901725",
          instagram: "https://www.instagram.com/waqas.pansar.store/",
          tiktok: "https://www.tiktok.com/@waqas.pansar.store",
          youtube: "https://www.youtube.com/@WaqasPansarStore.Ecommerce",
          pinterest: "https://www.pinterest.com/waqas.pansar/",
          linkedin: "https://www.linkedin.com/in/waqaspansarstore/",
          threads: "https://www.threads.com/@waqas.pansar.store",
        },
        branding: {
          logoUrl,
          faviconUrl: logoUrl,
          primaryColor: "#084a2a",
          secondaryColor: "#fcf7e8",
          accentColor: "#c9a227",
          logoAssetId: null,
          faviconAssetId: null,
        },
        preferences: {
          defaultLanguage: "en",
          urduAvailable: true,
          rtlSupport: false,
          currencyDisplay: "PKR",
          timezone: "Asia/Karachi",
          deliveryCharge: 0,
          freeShippingMinimum: null,
        },
        seo: {
          title: "WAQAS PANSAR STORE | Herbal Products Online in Karachi",
          description: "Buy herbal hair oil, kalonji, chia seeds, gond katira, jadi bootiyan, arq, sharbat aur murabba online in Karachi from WAQAS PANSAR STORE, Shop #128 Babar Market Landhi. WhatsApp order: 03257018470.",
          keywords: "pansari karachi, herbal products karachi, jadi bootiyan, kalonji seeds, gond katira, herbal hair oil, waqas pansar store, landhi",
          socialImageUrl: heroUrl,
          socialImageAssetId: null,
        },
        updatedAt: Timestamp.now(),
      }, { merge: true });
      return NextResponse.json({ ok: true, heroUrl, logoUrl });
    }
    return NextResponse.json({ ok: false }, { status: 400 });
  } catch (error) {
    return NextResponse.json({ ok: false, error: String(error) }, { status: 502 });
  }
}
