import { createHash } from "node:crypto";
import { NextResponse } from "next/server";
import { Timestamp, getFirestore } from "firebase-admin/firestore";
import { getFirebaseAdminApp, isFirebaseAdminConfigured } from "@/lib/firebase/admin";

// Temporary product update endpoint. Removed after use.
const SECRET_HASH = "fbd3e8332e28dfdd398fc7c65091e242aba2c48e714cb3972f3f09f06d13ed13";

async function upload(slug: string, suffix: string, imageBase64: string): Promise<string> {
  const cloudName = process.env.CLOUDINARY_CLOUD_NAME!;
  const apiKey = process.env.CLOUDINARY_API_KEY!;
  const apiSecret = process.env.CLOUDINARY_API_SECRET!;
  const timestamp = Math.floor(Date.now() / 1000);
  const folder = "waqas-pansar-store/products";
  const publicId = `${slug}-${suffix}`;
  const signature = createHash("sha1").update(`folder=${folder}&public_id=${publicId}&timestamp=${timestamp}${apiSecret}`).digest("hex");
  const form = new FormData();
  form.set("file", `data:image/jpeg;base64,${imageBase64}`);
  form.set("api_key", apiKey);
  form.set("timestamp", String(timestamp));
  form.set("folder", folder);
  form.set("public_id", publicId);
  form.set("signature", signature);
  const res = await fetch(`https://api.cloudinary.com/v1_1/${cloudName}/image/upload`, { method: "POST", body: form });
  const data = (await res.json()) as { secure_url?: string; error?: { message?: string } };
  if (!res.ok || !data.secure_url) throw new Error(data.error?.message || `upload ${res.status}`);
  return data.secure_url;
}

export async function POST(request: Request) {
  const secret = request.headers.get("x-seed-secret") || "";
  if (createHash("sha256").update(secret).digest("hex") !== SECRET_HASH) {
    return NextResponse.json({ ok: false, error: "unauthorized" }, { status: 401 });
  }
  if (!isFirebaseAdminConfigured() || !process.env.CLOUDINARY_CLOUD_NAME) {
    return NextResponse.json({ ok: false, error: "not configured" }, { status: 503 });
  }
  const body = (await request.json()) as { slug: string; images: string[]; description: string; shortDescription: string };
  try {
    const suffixes = ["bottle", "bowl", "combo"];
    const urls: string[] = [];
    for (let i = 0; i < body.images.length; i += 1) {
      urls.push(await upload(body.slug, suffixes[i] ?? `img${i}`, body.images[i]));
    }
    const firestore = getFirestore(getFirebaseAdminApp());
    await firestore.collection("products").doc(body.slug).update({
      images: urls,
      description: body.description,
      shortDescription: body.shortDescription,
      updatedAt: Timestamp.now(),
    });
    return NextResponse.json({ ok: true, slug: body.slug });
  } catch (error) {
    return NextResponse.json({ ok: false, error: String(error) }, { status: 502 });
  }
}
