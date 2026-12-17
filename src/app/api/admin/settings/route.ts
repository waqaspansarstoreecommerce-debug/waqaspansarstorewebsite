import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { getAuth } from "firebase-admin/auth";
import { getFirebaseAdminApp, isFirebaseAdminConfigured } from "@/lib/firebase/admin";
import { getStoreSettings, updateStoreSettings } from "@/services/store-settings.service";
import { validateStoreSettings } from "@/validations/store-settings";

async function requireAdmin(request: Request) {
  const authorization = request.headers.get("authorization");
  const token = authorization?.startsWith("Bearer ") ? authorization.slice(7) : null;
  if (!token || !isFirebaseAdminConfigured()) return null;
  const app = getFirebaseAdminApp();
  const decoded = await getAuth(app).verifyIdToken(token);
  return decoded.admin === true ? { app, uid: decoded.uid } : null;
}

export async function GET(request: Request) {
  const admin = await requireAdmin(request).catch(() => null);
  if (!admin) return NextResponse.json({ success: false, error: "Administrator authorization required." }, { status: 403 });

  try {
    const settings = await getStoreSettings();
    return NextResponse.json({ success: true, settings });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to load store settings.";
    return NextResponse.json({ success: false, error: message }, { status: 503 });
  }
}

export async function PUT(request: Request) {
  const admin = await requireAdmin(request).catch(() => null);
  if (!admin) return NextResponse.json({ success: false, error: "Administrator authorization required." }, { status: 403 });

  try {
    const body = await request.json() as unknown;
    const validation = validateStoreSettings(body);
    if (!validation.success || !validation.value) {
      return NextResponse.json({ success: false, error: "Please correct the highlighted settings.", fields: validation.fields }, { status: 400 });
    }

    const settings = await updateStoreSettings(validation.value, admin.uid);
    revalidatePath("/", "layout");
    revalidatePath("/contact");
    return NextResponse.json({ success: true, settings, message: "Store settings saved successfully." });
  } catch (error) {
    if (error instanceof SyntaxError) {
      return NextResponse.json({ success: false, error: "Invalid request body." }, { status: 400 });
    }
    return NextResponse.json({ success: false, error: "Unable to save store settings." }, { status: 500 });
  }
}
