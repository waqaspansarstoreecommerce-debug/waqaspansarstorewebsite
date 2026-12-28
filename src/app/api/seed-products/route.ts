import { createHash } from "node:crypto";
import { NextResponse } from "next/server";
import { Timestamp, getFirestore } from "firebase-admin/firestore";
import { getFirebaseAdminApp, isFirebaseAdminConfigured } from "@/lib/firebase/admin";

// Temporary stock update endpoint. Removed after use.
const SECRET_HASH = "b13c100b9b80a69db074e9165485d06a9bdfa7a2e9299c446bae317f4596cab5";

export async function POST(request: Request) {
  const secret = request.headers.get("x-seed-secret") || "";
  if (createHash("sha256").update(secret).digest("hex") !== SECRET_HASH) {
    return NextResponse.json({ ok: false, error: "unauthorized" }, { status: 401 });
  }
  if (!isFirebaseAdminConfigured()) {
    return NextResponse.json({ ok: false, error: "firebase not configured" }, { status: 503 });
  }
  const body = (await request.json()) as { slug: string; stockQuantity: number };
  const qty = Math.max(100, Math.min(500, Math.round(body.stockQuantity)));
  const firestore = getFirestore(getFirebaseAdminApp());
  await firestore.collection("products").doc(body.slug).update({
    stockQuantity: qty,
    inventoryTracked: true,
    inventoryLastUpdatedAt: Timestamp.now(),
    updatedAt: Timestamp.now(),
  });
  return NextResponse.json({ ok: true, slug: body.slug, stockQuantity: qty });
}
