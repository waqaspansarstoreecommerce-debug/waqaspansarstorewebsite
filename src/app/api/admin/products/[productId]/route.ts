import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { getAuth } from "firebase-admin/auth";
import { getFirebaseAdminApp, isFirebaseAdminConfigured } from "@/lib/firebase/admin";
import { validateProductInput } from "@/validations/product";
import { adminProductService } from "@/services/admin-product.service";

async function requireAdmin(request: Request) {
  const authorization = request.headers.get("authorization");
  const token = authorization?.startsWith("Bearer ") ? authorization.slice(7) : null;
  if (!token || !isFirebaseAdminConfigured()) return null;

  const app = getFirebaseAdminApp();
  const decoded = await getAuth(app).verifyIdToken(token);
  if (decoded.admin !== true) return null;
  return decoded.uid;
}

export async function GET(request: Request, { params }: { params: Promise<{ productId: string }> }) {
  const adminUid = await requireAdmin(request).catch(() => null);
  if (!adminUid) return NextResponse.json({ success: false, error: "Administrator authorization required." }, { status: 403 });

  const { productId } = await params;
  const product = await adminProductService.getById(productId);
  if (!product) return NextResponse.json({ success: false, error: "Product not found." }, { status: 404 });

  return NextResponse.json({ success: true, product });
}

export async function PUT(request: Request, { params }: { params: Promise<{ productId: string }> }) {
  const adminUid = await requireAdmin(request).catch(() => null);
  if (!adminUid) return NextResponse.json({ success: false, error: "Administrator authorization required." }, { status: 403 });

  try {
    const { productId } = await params;
    const body = await request.json() as Record<string, unknown>;
    const validation = validateProductInput(body);

    if (!validation.success || !validation.value) {
      return NextResponse.json({ success: false, error: "Please correct product fields.", fields: validation.fields }, { status: 400 });
    }

    await adminProductService.update(productId, validation.value, adminUid);
    revalidatePath("/", "page");
    revalidatePath("/shop");
    revalidatePath("/product/[slug]", "page");
    revalidatePath("/categories/[slug]", "page");
    revalidatePath("/collections/[slug]", "page");
    return NextResponse.json({ success: true, message: "Product updated." });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to update product.";
    return NextResponse.json({ success: false, error: message }, { status: 400 });
  }
}

export async function DELETE(request: Request, { params }: { params: Promise<{ productId: string }> }) {
  const adminUid = await requireAdmin(request).catch(() => null);
  if (!adminUid) return NextResponse.json({ success: false, error: "Administrator authorization required." }, { status: 403 });

  const { productId } = await params;

  try {
    await adminProductService.archive(productId, adminUid);
    revalidatePath("/", "page");
    revalidatePath("/shop");
    revalidatePath("/product/[slug]", "page");
    return NextResponse.json({ success: true, message: "Product archived/inactivated instead of permanently deleted." });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to archive product.";
    return NextResponse.json({ success: false, error: message }, { status: 400 });
  }
}
