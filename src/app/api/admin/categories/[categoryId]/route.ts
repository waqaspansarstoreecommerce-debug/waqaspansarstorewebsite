import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { getAuth } from "firebase-admin/auth";
import { getFirestore } from "firebase-admin/firestore";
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

export async function GET(request: Request, { params }: { params: Promise<{ categoryId: string }> }) {
  const adminUid = await requireAdmin(request).catch(() => null);
  if (!adminUid) return NextResponse.json({ success: false, error: "Administrator authorization required." }, { status: 403 });

  const { categoryId } = await params;
  const category = await adminCategoryService.getById(categoryId);
  if (!category) return NextResponse.json({ success: false, error: "Category not found." }, { status: 404 });
  try {
    const firestore = getFirestore(getFirebaseAdminApp());
    const [byId, bySlug] = await Promise.all([
      firestore.collection("products").where("categoryId", "==", category.id).limit(100).get(),
      firestore.collection("products").where("categoryId", "==", category.slug).limit(100).get(),
    ]);
    const products = new Map<string, { id: string; name: string; slug: string; status: string }>();
    for (const document of [...byId.docs, ...bySlug.docs]) {
      const data = document.data();
      products.set(document.id, {
        id: document.id,
        name: typeof data.name === "string" ? data.name : "",
        slug: typeof data.slug === "string" ? data.slug : "",
        status: typeof data.status === "string" ? data.status : "draft",
      });
    }
    return NextResponse.json({ success: true, category, products: Array.from(products.values()) });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to load category products.";
    return NextResponse.json({ success: false, error: message }, { status: 503 });
  }
}

export async function PUT(request: Request, { params }: { params: Promise<{ categoryId: string }> }) {
  const adminUid = await requireAdmin(request).catch(() => null);
  if (!adminUid) return NextResponse.json({ success: false, error: "Administrator authorization required." }, { status: 403 });

  try {
    const { categoryId } = await params;
    const body = await request.json() as Record<string, unknown>;
    const validation = validateCategoryInput(body);

    if (!validation.success || !validation.value) {
      return NextResponse.json({ success: false, error: "Please correct category fields.", fields: validation.fields }, { status: 400 });
    }

    await adminCategoryService.update(categoryId, validation.value, adminUid);
    revalidatePath("/", "page");
    revalidatePath("/categories", "page");
    revalidatePath("/categories/[slug]", "page");
    revalidatePath("/shop");
    return NextResponse.json({ success: true, message: "Category updated." });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to update category.";
    return NextResponse.json({ success: false, error: message }, { status: 400 });
  }
}

export async function DELETE(request: Request, { params }: { params: Promise<{ categoryId: string }> }) {
  const adminUid = await requireAdmin(request).catch(() => null);
  if (!adminUid) return NextResponse.json({ success: false, error: "Administrator authorization required." }, { status: 403 });

  const { categoryId } = await params;

  try {
    const result = await adminCategoryService.deleteSafely(categoryId, adminUid);
    revalidatePath("/", "page");
    revalidatePath("/categories", "page");
    revalidatePath("/categories/[slug]", "page");
    return NextResponse.json({
      success: true,
      archived: result.archived,
      message: result.archived
        ? "Category had linked products and was archived instead of deleted."
        : "Category deleted.",
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to delete category.";
    return NextResponse.json({ success: false, error: message }, { status: 400 });
  }
}
