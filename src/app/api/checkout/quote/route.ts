import { NextResponse } from "next/server";
import { getFirestore } from "firebase-admin/firestore";
import { getFirebaseAdminApp, isFirebaseAdminConfigured } from "@/lib/firebase/admin";
import { getStoreSettings } from "@/services/store-settings.service";
import { calculateDeliveryCharge, calculatePayableTotal } from "@/validations/checkout-pricing";

interface QuoteItem {
  productSlug: string;
  quantity: number;
}

function isQuoteItem(value: unknown): value is QuoteItem {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const item = value as Record<string, unknown>;
  return typeof item.productSlug === "string" &&
    /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(item.productSlug) &&
    typeof item.quantity === "number" &&
    Number.isInteger(item.quantity) &&
    item.quantity >= 1 &&
    item.quantity <= 99;
}

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ success: false, error: "Invalid request body." }, { status: 400 });
  }

  if (!body || typeof body !== "object" || Array.isArray(body) || !Array.isArray((body as Record<string, unknown>).items)) {
    return NextResponse.json({ success: false, error: "Cart items are required." }, { status: 400 });
  }

  const rawItems = (body as { items: unknown[] }).items;
  if (rawItems.length < 1 || rawItems.length > 100 || !rawItems.every(isQuoteItem)) {
    return NextResponse.json({ success: false, error: "Cart items or quantities are invalid." }, { status: 400 });
  }
  const items = rawItems as QuoteItem[];
  if (new Set(items.map((item) => item.productSlug)).size !== items.length) {
    return NextResponse.json({ success: false, error: "Cart items must contain each product only once." }, { status: 400 });
  }
  if (!isFirebaseAdminConfigured()) {
    return NextResponse.json({ success: false, error: "Checkout pricing is temporarily unavailable." }, { status: 503 });
  }

  try {
    const firestore = getFirestore(getFirebaseAdminApp());
    const uniqueSlugs = items.map((item) => item.productSlug);
    const batches: string[][] = [];
    for (let index = 0; index < uniqueSlugs.length; index += 30) {
      batches.push(uniqueSlugs.slice(index, index + 30));
    }

    const snapshots = await Promise.all(batches.map((batch) =>
      firestore.collection("products").where("slug", "in", batch).get(),
    ));
    const products = new Map<string, FirebaseFirestore.DocumentData>();
    for (const snapshot of snapshots) {
      for (const document of snapshot.docs) {
        const data = document.data();
        if (data.status === "active" && typeof data.slug === "string") products.set(data.slug, data);
      }
    }

    let subtotal = 0;
    for (const item of items) {
      const product = products.get(item.productSlug);
      if (!product || typeof product.price !== "number" || !Number.isFinite(product.price) || product.price < 0) {
        return NextResponse.json({ success: false, error: "One or more cart products are unavailable." }, { status: 409 });
      }

      const stockQuantity = typeof product.stockQuantity === "number" &&
        Number.isInteger(product.stockQuantity) &&
        product.stockQuantity >= 0
        ? product.stockQuantity
        : null;
      const allowBackorders = product.allowBackorders === true;
      if (product.inventoryTracked !== true || stockQuantity === null ||
        (!allowBackorders && stockQuantity < item.quantity)) {
        return NextResponse.json({ success: false, error: "One or more cart products are unavailable or out of stock." }, { status: 409 });
      }

      const unitPrice = Math.round(product.price * 100) / 100;
      subtotal += Math.round(unitPrice * item.quantity * 100) / 100;
    }
    subtotal = Math.round(subtotal * 100) / 100;

    const settings = await getStoreSettings();
    const deliveryCharge = calculateDeliveryCharge(
      subtotal,
      settings.preferences.deliveryCharge,
      settings.preferences.freeShippingMinimum,
    );

    return NextResponse.json({
      success: true,
      subtotal,
      discount: 0,
      deliveryCharge,
      payableAmount: calculatePayableTotal(subtotal, 0, deliveryCharge),
    });
  } catch (error) {
    const code = typeof error === "object" && error !== null && "code" in error
      ? String(error.code)
      : "unknown";
    const name = error instanceof Error ? error.name : "Error";
    console.error("Checkout quote could not be calculated.", { code, name });
    return NextResponse.json({ success: false, error: "Checkout pricing is temporarily unavailable." }, { status: 503 });
  }
}
