import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { getAuth } from "firebase-admin/auth";
import { getFirestore, Timestamp } from "firebase-admin/firestore";
import { getFirebaseAdminApp, isFirebaseAdminConfigured } from "@/lib/firebase/admin";

async function requireAdmin(request: Request) {
  const authorization = request.headers.get("authorization");
  const token = authorization?.startsWith("Bearer ") ? authorization.slice(7) : null;
  if (!token || !isFirebaseAdminConfigured()) return null;
  const app = getFirebaseAdminApp();
  const decoded = await getAuth(app).verifyIdToken(token);
  return decoded.admin === true ? { app, uid: decoded.uid } : null;
}

export async function GET(request: Request, { params }: { params: Promise<{ productId: string }> }) {
  const admin = await requireAdmin(request).catch(() => null);
  if (!admin) return NextResponse.json({ success: false, error: "Administrator authorization required." }, { status: 403 });
  try {
    const { productId } = await params;
    const firestore = getFirestore(admin.app);
    const productSnapshot = await firestore.collection("products").doc(productId).get();
    if (!productSnapshot.exists) return NextResponse.json({ success: false, error: "Product not found." }, { status: 404 });

    const data = productSnapshot.data() || {};
    const movementsSnapshot = await firestore.collection("inventoryMovements").where("productId", "==", productId).orderBy("timestamp", "desc").limit(100).get();

    return NextResponse.json({
      success: true,
      inventory: {
        productId,
        name: typeof data.name === "string" ? data.name : "",
        sku: typeof data.sku === "string" ? data.sku : null,
        stockQuantity: typeof data.stockQuantity === "number" ? data.stockQuantity : null,
        inventoryTracked: data.inventoryTracked === true,
        lowStockThreshold: typeof data.lowStockThreshold === "number" ? data.lowStockThreshold : null,
        allowBackorders: data.allowBackorders === true,
      },
      movements: movementsSnapshot.docs.map((document) => {
        const movement = document.data();
        return {
          id: document.id,
          previousQuantity: typeof movement.previousQuantity === "number" ? movement.previousQuantity : null,
          newQuantity: typeof movement.newQuantity === "number" ? movement.newQuantity : null,
          quantityDifference: typeof movement.quantityDifference === "number" ? movement.quantityDifference : null,
          reason: typeof movement.reason === "string" ? movement.reason : "",
          type: typeof movement.type === "string" ? movement.type : "manual",
          adminUid: typeof movement.adminUid === "string" ? movement.adminUid : null,
          timestamp: typeof movement.timestamp?.toDate === "function" ? movement.timestamp.toDate().toISOString() : "",
        };
      }),
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to load inventory detail.";
    return NextResponse.json({ success: false, error: message }, { status: 503 });
  }
}

export async function PUT(request: Request, { params }: { params: Promise<{ productId: string }> }) {
  const admin = await requireAdmin(request).catch(() => null);
  if (!admin) return NextResponse.json({ success: false, error: "Administrator authorization required." }, { status: 403 });

  try {
    const { productId } = await params;
    const body = await request.json() as {
      action?: unknown;
      quantity?: unknown;
      reason?: unknown;
      lowStockThreshold?: unknown;
      inventoryTracked?: unknown;
      allowBackorders?: unknown;
    };

    const action = typeof body.action === "string" ? body.action : "";
    const reason = typeof body.reason === "string" ? body.reason.trim() : "";
    if (!reason || reason.length < 3 || reason.length > 300) {
      return NextResponse.json({ success: false, error: "A stock adjustment reason between 3 and 300 characters is required." }, { status: 400 });
    }

    if (body.lowStockThreshold !== undefined || body.inventoryTracked !== undefined || body.allowBackorders !== undefined) {
      if (body.lowStockThreshold !== undefined && (typeof body.lowStockThreshold !== "number" || !Number.isInteger(body.lowStockThreshold) || body.lowStockThreshold < 0)) {
        return NextResponse.json({ success: false, error: "Low-stock threshold must be a non-negative whole number." }, { status: 400 });
      }
      if (body.inventoryTracked !== undefined && typeof body.inventoryTracked !== "boolean") {
        return NextResponse.json({ success: false, error: "Inventory tracking must be true or false." }, { status: 400 });
      }
      if (body.allowBackorders !== undefined && typeof body.allowBackorders !== "boolean") {
        return NextResponse.json({ success: false, error: "Backorder permission must be true or false." }, { status: 400 });
      }

      const firestore = getFirestore(admin.app);
      const ref = firestore.collection("products").doc(productId);
      await firestore.runTransaction(async (transaction) => {
        const snapshot = await transaction.get(ref);
        if (!snapshot.exists) throw new Error("ProductNotFound");
        const data = snapshot.data() || {};
        const timestamp = Timestamp.now();
        const updates: Record<string, unknown> = { inventoryLastUpdatedAt: timestamp, updatedAt: timestamp, updatedBy: admin.uid };
        if (body.lowStockThreshold !== undefined) updates.lowStockThreshold = body.lowStockThreshold;
        if (body.inventoryTracked !== undefined) updates.inventoryTracked = body.inventoryTracked;
        if (body.allowBackorders !== undefined) updates.allowBackorders = body.allowBackorders;

        transaction.update(ref, updates);
      });

      return NextResponse.json({ success: true, message: "Inventory settings updated." });
    }

    if (!["increase", "decrease", "set"].includes(action)) {
      return NextResponse.json({ success: false, error: "Action must be increase, decrease or set." }, { status: 400 });
    }
    if (typeof body.quantity !== "number" || !Number.isInteger(body.quantity) || body.quantity < 0) {
      return NextResponse.json({ success: false, error: "Quantity must be a non-negative whole number." }, { status: 400 });
    }

    const adjustmentQuantity = body.quantity;
    const firestore = getFirestore(admin.app);
    const ref = firestore.collection("products").doc(productId);

    await firestore.runTransaction(async (transaction) => {
      const snapshot = await transaction.get(ref);
      if (!snapshot.exists) throw new Error("ProductNotFound");
      const data = snapshot.data() || {};

      if (data.inventoryTracked !== true) {
        throw new Error("InventoryNotTracked");
      }
      if (typeof data.stockQuantity !== "number") {
        throw new Error("StockQuantityUnavailable");
      }

      const previousQuantity = data.stockQuantity;
      let newQuantity = previousQuantity;
      let movementType = "manual-exact";

      if (action === "increase") {
        newQuantity = previousQuantity + adjustmentQuantity;
        movementType = "manual-increase";
      } else if (action === "decrease") {
        newQuantity = previousQuantity - adjustmentQuantity;
        movementType = "manual-decrease";
        if (newQuantity < 0) throw new Error("NegativeStock");
      } else {
        newQuantity = adjustmentQuantity;
      }

      const timestamp = Timestamp.now();
      transaction.update(ref, {
        stockQuantity: newQuantity,
        inventoryTracked: true,
        inventoryLastUpdatedAt: timestamp,
        updatedAt: timestamp,
        updatedBy: admin.uid,
      });
      transaction.set(firestore.collection("inventoryMovements").doc(), {
        productId,
        productName: typeof data.name === "string" ? data.name : null,
        previousQuantity,
        newQuantity,
        quantityDifference: newQuantity - previousQuantity,
        reason,
        type: movementType,
        adminUid: admin.uid,
        timestamp,
      });
    });

    revalidatePath("/shop");
    revalidatePath("/product/[slug]", "page");
    revalidatePath("/", "page");
    return NextResponse.json({ success: true, message: "Stock quantity updated." });
  } catch (error) {
    if (error instanceof SyntaxError) return NextResponse.json({ success: false, error: "Invalid request body." }, { status: 400 });
    const message = error instanceof Error ? error.message : "";
    if (message === "ProductNotFound") return NextResponse.json({ success: false, error: "Product not found." }, { status: 404 });
    if (message === "InventoryNotTracked") return NextResponse.json({ success: false, error: "Inventory tracking must be enabled before stock adjustments." }, { status: 409 });
    if (message === "StockQuantityUnavailable") return NextResponse.json({ success: false, error: "The product has no verified stock quantity." }, { status: 409 });
    if (message === "NegativeStock") return NextResponse.json({ success: false, error: "Stock cannot be negative." }, { status: 409 });
    return NextResponse.json({ success: false, error: "Unable to update inventory." }, { status: 500 });
  }
}
