import { createHash } from "node:crypto";
import { NextResponse } from "next/server";
import { Timestamp, getFirestore } from "firebase-admin/firestore";
import { getFirebaseAdminApp, isFirebaseAdminConfigured } from "@/lib/firebase/admin";
const SECRET_HASH = "791d273a48e8d01f0f865ae23921f61fdf3168e0eac013e136f406871eb1f21d";
export async function POST(request: Request) {
  const secret = request.headers.get("x-seed-secret") || "";
  if (createHash("sha256").update(secret).digest("hex") !== SECRET_HASH) {
    return NextResponse.json({ ok: false }, { status: 401 });
  }
  if (!isFirebaseAdminConfigured()) return NextResponse.json({ ok: false }, { status: 503 });
  const body = (await request.json()) as { slug: string; description: string; shortDescription: string };
  const firestore = getFirestore(getFirebaseAdminApp());
  await firestore.collection("products").doc(body.slug).update({
    description: body.description,
    fullDescription: body.description,
    shortDescription: body.shortDescription,
    updatedAt: Timestamp.now(),
  });
  return NextResponse.json({ ok: true });
}
