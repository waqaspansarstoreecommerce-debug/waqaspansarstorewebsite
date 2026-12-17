import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { getAuth } from "firebase-admin/auth";
import { getFirebaseAdminApp, isFirebaseAdminConfigured } from "@/lib/firebase/admin";
import { validateCategoryInput } from "@/validations/category";
import { adminCategoryService } from "@/services/admin-category.service";

async function requireAdmin(request: Request) {
  const authorization = request.headers.get("authorization");
  const token = authorization?.startsWith("Bearer ") ? authorization.slice(7) : null;
  if (!token || !isFirebaseAdminConfigured()) return null;

  const app = getFirebaseAdminApp();
  const decoded = await getAuth(app).verifyIdToken(token);
  if (decoded.admin !== true) return null;
  return decoded.uid;
}

export async function GET(request: Request) {
  const adminUid = await requireAdmin(request).catch(() => null);
  if (!adminUid) return NextResponse.json({ success: false, error: "Administrator authorization required." }, { status: 403 });

  try {
    const categories = await adminCategoryService.list();
    return NextResponse.json({ success: true, categories, nextCursor: null });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to load categories.";
    return NextResponse.json({ success: false, error: message }, { status: 503 });
  }
}

export async function POST(request: Request) {
  const adminUid = await requireAdmin(request).catch(() => null);
  if (!adminUid) return NextResponse.json({ success: false, error: "Administrator authorization required." }, { status: 403 });

  try {
    const body = await request.json() as Record<string, unknown>;
    const validation = validateCategoryInput(body);

    if (!validation.success || !validation.value) {
      return NextResponse.json({ success: false, error: "Please correct category fields.", fields: validation.fields }, { status: 400 });
    }

    const categoryId = await adminCategoryService.create(validation.value, adminUid);
    revalidatePath("/", "page");
    revalidatePath("/categories", "page");
    revalidatePath("/categories/[slug]", "page");
    revalidatePath("/shop");
    return NextResponse.json({ success: true, categoryId, message: "Category created." }, { status: 201 });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to create category.";
    return NextResponse.json({ success: false, error: message }, { status: 400 });
  }
}
