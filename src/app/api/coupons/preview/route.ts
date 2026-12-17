import { NextResponse } from "next/server";
import { getAuth } from "firebase-admin/auth";
import { getFirebaseAdminApp, isFirebaseAdminConfigured } from "@/lib/firebase/admin";
import { couponService, CouponError } from "@/services/coupon.service";
import { getFirestore } from "firebase-admin/firestore";

export async function POST(request: Request) {
  const authorization = request.headers.get("authorization");
  const token = authorization?.startsWith("Bearer ") ? authorization.slice(7) : null;
  if (!token) return NextResponse.json({ success: false, error: "Please sign in to apply a coupon." }, { status: 401 });
  if (!isFirebaseAdminConfigured()) return NextResponse.json({ success: false, error: "Coupon validation is not configured." }, { status: 503 });

  try {
    const app = getFirebaseAdminApp();
    const decoded = await getAuth(app).verifyIdToken(token);
    const body = await request.json() as { code?: unknown; items?: unknown };
    if (typeof body.code !== "string") return NextResponse.json({ success: false, error: "Coupon code is required." }, { status: 400 });
    if (!Array.isArray(body.items) || body.items.length < 1 || body.items.length > 100) {
      return NextResponse.json({ success: false, error: "Provide between 1 and 100 cart items." }, { status: 400 });
    }
    const seenSlugs = new Set<string>();
    for (const entry of body.items) {
      if (!entry || typeof entry !== "object") return NextResponse.json({ success: false, error: "One or more cart items are invalid." }, { status: 400 });
      const item = entry as Record<string, unknown>;
      if (typeof item.productSlug !== "string" || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(item.productSlug) ||
        typeof item.quantity !== "number" || !Number.isInteger(item.quantity) || item.quantity < 1 || item.quantity > 99) {
        return NextResponse.json({ success: false, error: "One or more cart items are invalid." }, { status: 400 });
      }
      if (seenSlugs.has(item.productSlug)) {
        return NextResponse.json({ success: false, error: "Cart items must contain each product only once." }, { status: 400 });
      }
      seenSlugs.add(item.productSlug);
    }

    const firestore = getFirestore(app);
    const lines = await Promise.all(body.items.map(async (entry) => {
      if (!entry || typeof entry !== "object") throw new CouponError("invalid-cart", "One or more cart items are invalid.");
      const item = entry as Record<string, unknown>;
      if (typeof item.productSlug !== "string" || typeof item.quantity !== "number" || !Number.isInteger(item.quantity) || item.quantity < 1 || item.quantity > 99) throw new CouponError("invalid-cart", "One or more cart items are invalid.");
      const productQuery = await firestore.collection("products").where("slug", "==", item.productSlug).limit(1).get();
      if (productQuery.empty) throw new CouponError("product-unavailable", "One or more cart products are unavailable.", 409);
      const document = productQuery.docs[0];
      const product = document.data();
      if (product.status !== "active" || typeof product.price !== "number" || !Number.isFinite(product.price) || product.price < 0) throw new CouponError("product-unavailable", "One or more cart products are unavailable.", 409);
      if (product.inventoryTracked !== true || typeof product.stockQuantity !== "number") throw new CouponError("stock-unavailable", "Inventory availability is not configured for one or more products.", 409);
      if (product.allowBackorders !== true && item.quantity > product.stockQuantity) throw new CouponError("insufficient-stock", `Only ${product.stockQuantity} unit(s) are available for ${String(product.name || item.productSlug)}.`, 409);
      return { productId: document.id, categoryId: typeof product.categoryId === "string" ? product.categoryId : "", quantity: item.quantity, unitPrice: Math.round(product.price * 100) / 100 };
    }));

    const preview = await couponService.preview(body.code, lines, decoded.uid);
    return NextResponse.json({ success: true, preview });
  } catch (error) {
    if (error instanceof SyntaxError) return NextResponse.json({ success: false, error: "Invalid request body." }, { status: 400 });
    if (error instanceof CouponError) return NextResponse.json({ success: false, error: error.message, code: error.codeName }, { status: error.status });
    return NextResponse.json({ success: false, error: "Unable to validate coupon." }, { status: 500 });
  }
}
