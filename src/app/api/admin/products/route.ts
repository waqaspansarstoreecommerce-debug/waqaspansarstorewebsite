import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { getAuth } from "firebase-admin/auth";
import { getFirebaseAdminApp, isFirebaseAdminConfigured } from "@/lib/firebase/admin";
import { validateProductInput } from "@/validations/product";
import { adminProductService } from "@/services/admin-product.service";

async function requireAdmin(request: Request) {
  const authorization = request.headers.get("authorization");
  const token = authorization?.startsWith("Bearer ") ? authorization.slice(7) : null;
  if (!token) return null;
  if (!isFirebaseAdminConfigured()) return null;

  const app = getFirebaseAdminApp();
  const decoded = await getAuth(app).verifyIdToken(token);
  if (decoded.admin !== true) return null;
  return { app, uid: decoded.uid };
}

export async function GET(request: Request) {
  const admin = await requireAdmin(request).catch(() => null);
  if (!admin) return NextResponse.json({ success: false, error: "Administrator authorization required." }, { status: 403 });

  try {
    const { searchParams } = new URL(request.url);
    const limit = Number(searchParams.get("limit") || "25");
    const status = searchParams.get("status") || "all";
    const sort = searchParams.get("sort") || "updated";
    const direction = searchParams.get("direction") || "desc";
    const cursor = searchParams.get("cursor") || "";
    const categoryId = searchParams.get("categoryId") || "all";

    if (!Number.isInteger(limit) || limit < 1 || limit > 100) {
      return NextResponse.json({ success: false, error: "Limit must be an integer between 1 and 100." }, { status: 400 });
    }
    if (!["all", "draft", "active", "inactive"].includes(status)) {
      return NextResponse.json({ success: false, error: "Invalid product status filter." }, { status: 400 });
    }
    if (!["name", "price", "updated"].includes(sort) || !["asc", "desc"].includes(direction)) {
      return NextResponse.json({ success: false, error: "Invalid product sort." }, { status: 400 });
    }
    if (cursor && !/^[A-Za-z0-9_-]+$/.test(cursor)) {
      return NextResponse.json({ success: false, error: "Invalid product pagination cursor." }, { status: 400 });
    }

    const result = await adminProductService.list({
      search: searchParams.get("search") || "",
      status,
      categoryId,
      sort: sort as "name" | "price" | "updated",
      direction: direction as "asc" | "desc",
      limit,
      cursor,
    });
    return NextResponse.json({ success: true, ...result });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to load products.";
    return NextResponse.json({ success: false, error: message }, { status: 503 });
  }
}

export async function POST(request: Request) {
  const admin = await requireAdmin(request).catch(() => null);
  if (!admin) return NextResponse.json({ success: false, error: "Administrator authorization required." }, { status: 403 });

  try {
    const body = await request.json() as Record<string, unknown>;
    const validation = validateProductInput(body);

    if (!validation.success || !validation.value) {
      return NextResponse.json({ success: false, error: "Please correct product fields.", fields: validation.fields }, { status: 400 });
    }

    const productId = await adminProductService.create(validation.value, admin.uid);
    revalidatePath("/", "page");
    revalidatePath("/shop");
    revalidatePath("/categories", "page");
    revalidatePath("/categories/[slug]", "page");
    return NextResponse.json({ success: true, productId, message: "Product created." }, { status: 201 });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to create product.";
    return NextResponse.json({ success: false, error: message }, { status: 400 });
  }
}
