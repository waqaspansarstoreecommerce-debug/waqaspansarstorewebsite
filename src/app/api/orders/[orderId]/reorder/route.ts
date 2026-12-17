import { NextResponse } from "next/server";
import { getAuth } from "firebase-admin/auth";
import { getFirestore } from "firebase-admin/firestore";
import { getFirebaseAdminApp, isFirebaseAdminConfigured } from "@/lib/firebase/admin";

export async function POST(request: Request, { params }: { params: Promise<{ orderId: string }> }) {
  const authorization = request.headers.get("authorization");
  const idToken = authorization?.startsWith("Bearer ") ? authorization.slice(7) : null;

  if (!idToken) {
    return NextResponse.json({ success: false, error: "Please sign in to reorder." }, { status: 401 });
  }

  if (!isFirebaseAdminConfigured()) {
    return NextResponse.json({ success: false, error: "Reorder is not configured yet. Server order lookup is unavailable." }, { status: 503 });
  }

  try {
    const app = getFirebaseAdminApp();
    const decoded = await getAuth(app).verifyIdToken(idToken);
    const { orderId } = await params;

    if (!/^[A-Za-z0-9_-]{12,128}$/.test(orderId)) {
      return NextResponse.json({ success: false, error: "Invalid order ID." }, { status: 400 });
    }

    const firestore = getFirestore(app);
    const orderSnapshot = await firestore.collection("orders").doc(orderId).get();

    if (!orderSnapshot.exists) {
      return NextResponse.json({ success: false, error: "Order not found." }, { status: 404 });
    }

    const order = orderSnapshot.data();
    if (!order || order.customerId !== decoded.uid) {
      return NextResponse.json({ success: false, error: "You are not authorized to reorder this order." }, { status: 403 });
    }

    const previousLines = Array.isArray(order.lines) ? order.lines : [];
    const eligible = [] as Array<{ productSlug: string; name: string; quantity: number; currentPrice: number }>;

    for (const previousLine of previousLines) {
      const productSlug = typeof previousLine.productSlug === "string" ? previousLine.productSlug : "";
      const quantity = typeof previousLine.quantity === "number" ? previousLine.quantity : 0;
      const productQuery = await firestore.collection("products").where("slug", "==", productSlug).limit(1).get();
      if (productQuery.empty) {
        return NextResponse.json(
          {
            success: false,
            error: `Product ${String(previousLine.name || "Unknown product")} no longer exists in the catalog.`,
          },
          { status: 410 },
        );
      }

      const productDocument = productQuery.docs[0];
      const product = productDocument.data();
      const productName = typeof product.name === "string" ? product.name : String(previousLine.name || "Product");

      if (product.status !== "active") {
        return NextResponse.json(
          {
            success: false,
            error: `Product ${productName} is unavailable.`,
          },
          { status: 410 },
        );
      }

      if (typeof product.price !== "number" || !Number.isFinite(product.price) || product.price < 0) {
        return NextResponse.json(
          {
            success: false,
            error: `Current price for product ${productName} is unavailable.`,
          },
          { status: 410 },
        );
      }

      if (product.inventoryTracked !== true || typeof product.stockQuantity !== "number") {
        return NextResponse.json({ success: false, error: `Availability for product ${productName} is not configured.` }, { status: 410 });
      }
      if (product.allowBackorders !== true && quantity > product.stockQuantity) {
        return NextResponse.json({ success: false, error: `Only ${product.stockQuantity} unit(s) of ${productName} are currently available.` }, { status: 410 });
      }

      if (!Number.isInteger(quantity) || quantity < 1 || quantity > 99) {
        return NextResponse.json(
          {
            success: false,
            error: `Quantity for product ${productName} is invalid.`,
          },
          { status: 410 },
        );
      }

      eligible.push({
        productSlug,
        name: productName,
        quantity,
        currentPrice: product.price,
      });
    }

    return NextResponse.json({
      success: true,
      eligible,
      message:
        eligible.length > 0
          ? "Eligible products were verified using current catalog prices and availability. Return these products to the cart review flow."
          : "No eligible products could be added to the cart.",
    });
  } catch (error) {
    if (error instanceof SyntaxError) {
      return NextResponse.json({ success: false, error: "Invalid request body." }, { status: 400 });
    }

    return NextResponse.json({ success: false, error: "Unable to verify or prepare the reorder." }, { status: 401 });
  }
}
