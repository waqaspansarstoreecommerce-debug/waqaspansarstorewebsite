import { createHash } from "node:crypto";
import { NextResponse } from "next/server";
import { FieldValue, Timestamp, getFirestore } from "firebase-admin/firestore";
import { getFirebaseAdminApp, isFirebaseAdminConfigured } from "@/lib/firebase/admin";

// Temporary one-time product seeding endpoint. Removed after seeding.
const SECRET_HASH = "2f4536597f03d8107012b012a272da59f2ba85406f8064f5b3ba86ea4694e71b";

export async function POST(request: Request) {
  const secret = request.headers.get("x-seed-secret") || "";
  if (createHash("sha256").update(secret).digest("hex") !== SECRET_HASH) {
    return NextResponse.json({ ok: false, error: "unauthorized" }, { status: 401 });
  }
  if (!isFirebaseAdminConfigured()) {
    return NextResponse.json({ ok: false, error: "firebase not configured" }, { status: 503 });
  }
  const body = (await request.json()) as {
    product: Record<string, unknown> & { slug: string; categorySlug: string; collectionSlug: string };
    imageBase64: string;
  };
  const product = body.product;

  // Upload image to Cloudinary (signed)
  const cloudName = process.env.CLOUDINARY_CLOUD_NAME;
  const apiKey = process.env.CLOUDINARY_API_KEY;
  const apiSecret = process.env.CLOUDINARY_API_SECRET;
  if (!cloudName || !apiKey || !apiSecret) {
    return NextResponse.json({ ok: false, error: "cloudinary not configured" }, { status: 503 });
  }
  const timestamp = Math.floor(Date.now() / 1000);
  const folder = "waqas-pansar-store/products";
  const publicId = product.slug;
  const toSign = `folder=${folder}&public_id=${publicId}&timestamp=${timestamp}${apiSecret}`;
  const signature = createHash("sha1").update(toSign).digest("hex");
  const form = new FormData();
  form.set("file", `data:image/jpeg;base64,${body.imageBase64}`);
  form.set("api_key", apiKey);
  form.set("timestamp", String(timestamp));
  form.set("folder", folder);
  form.set("public_id", publicId);
  form.set("signature", signature);
  let imageUrl = "";
  if (body.imageBase64) {
    const uploadRes = await fetch(`https://api.cloudinary.com/v1_1/${cloudName}/image/upload`, {
      method: "POST",
      body: form,
    });
    const upload = (await uploadRes.json()) as { secure_url?: string; error?: { message?: string } };
    if (!uploadRes.ok || !upload.secure_url) {
      return NextResponse.json(
        { ok: false, error: `cloudinary upload failed: ${upload.error?.message || uploadRes.status}` },
        { status: 502 },
      );
    }
    imageUrl = upload.secure_url;
  }

  const firestore = getFirestore(getFirebaseAdminApp());
  const categorySnap = await firestore.collection("categories").where("slug", "==", product.categorySlug).limit(1).get();
  const collectionSnap = await firestore.collection("collections").where("slug", "==", product.collectionSlug).limit(1).get();
  if (categorySnap.empty || collectionSnap.empty) {
    return NextResponse.json({ ok: false, error: "category or collection not found" }, { status: 400 });
  }
  const categoryId = categorySnap.docs[0].id;
  const collectionId = collectionSnap.docs[0].id;
  const { categorySlug: _c, collectionSlug: _col, baseImage: _b, priceConfidence: _p, ...fields } = product;
  const now = Timestamp.now();
  const productRef = firestore.collection("products").doc(product.slug);
  const existing = await productRef.get();
  await productRef.set(
    {
      ...fields,
      categoryId,
      collectionIds: [collectionId],
      ...(imageUrl ? { images: [imageUrl] } : {}),
      status: "active",
      inventoryTracked: true,
      stockQuantity: 50,
      lowStockThreshold: 5,
      allowBackorders: false,
      isNewArrival: true,
      isFeatured: false,
      description: product.fullDescription,
      ...(existing.exists ? {} : { createdAt: now }),
      updatedAt: now,
    },
    { merge: true },
  );
  await firestore.collection("collections").doc(collectionId).update({
    productIds: FieldValue.arrayUnion(product.slug),
    updatedAt: now,
  });
  return NextResponse.json({ ok: true, slug: product.slug, image: imageUrl });
}
