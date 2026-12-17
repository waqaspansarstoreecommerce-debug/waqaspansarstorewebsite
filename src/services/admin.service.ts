import "server-only";
import type { App } from "firebase-admin/app";
import {
  getFirestore,
  Timestamp,
  type QueryDocumentSnapshot,
} from "firebase-admin/firestore";
import type {
  AdminDashboardActivity,
  AdminDashboardData,
  AdminDashboardLowStockProduct,
  AdminDashboardRecentOrder,
} from "@/types/admin-dashboard";

function timestampToString(value: unknown): string | null {
  if (value instanceof Timestamp) return value.toDate().toISOString();
  if (value instanceof Date) return value.toISOString();
  if (typeof value === "string" && !Number.isNaN(Date.parse(value))) {
    return new Date(value).toISOString();
  }
  return null;
}

async function getLowStockProducts(app: App) {
  const query = getFirestore(app)
    .collection("products")
    .where("inventoryTracked", "==", true);
  const lowStockProducts: AdminDashboardLowStockProduct[] = [];
  let lowStockProductCount = 0;

  function collectLowStockProduct(document: QueryDocumentSnapshot) {
    const data = document.data();
    const stockQuantity = data.stockQuantity;
    const lowStockThreshold = data.lowStockThreshold;

    if (
      typeof stockQuantity !== "number" ||
      !Number.isFinite(stockQuantity) ||
      stockQuantity <= 0 ||
      typeof lowStockThreshold !== "number" ||
      !Number.isFinite(lowStockThreshold) ||
      stockQuantity > lowStockThreshold
    ) return;

    lowStockProductCount += 1;
    lowStockProducts.push({
      id: document.id,
      name: typeof data.name === "string" ? data.name : "Product name unavailable",
      sku: typeof data.sku === "string" ? data.sku : null,
      stockQuantity,
      lowStockThreshold,
    });
    lowStockProducts.sort((left, right) => left.stockQuantity - right.stockQuantity);
    if (lowStockProducts.length > 5) lowStockProducts.pop();
  }

  await new Promise<void>((resolve, reject) => {
    const stream = query.stream();
    stream.on("data", collectLowStockProduct);
    stream.on("error", reject);
    stream.on("end", resolve);
  });

  return { lowStockProductCount, lowStockProducts };
}

export const adminService = Object.freeze({
  getDashboardSummary: async (app: App): Promise<AdminDashboardData> => {
    const firestore = getFirestore(app);
    const [
      productsCountSnapshot,
      ordersCountSnapshot,
      customersCountSnapshot,
      pendingOrdersCountSnapshot,
      recentOrdersSnapshot,
      recentActivitySnapshot,
      lowStock,
    ] = await Promise.all([
      firestore.collection("products").count().get(),
      firestore.collection("orders").count().get(),
      firestore.collection("customers").count().get(),
      firestore.collection("orders").where("status", "==", "pending").count().get(),
      firestore.collection("orders").orderBy("createdAt", "desc").limit(5).get(),
      firestore.collection("inventoryMovements").orderBy("timestamp", "desc").limit(5).get(),
      getLowStockProducts(app),
    ]);

    const recentOrders: AdminDashboardRecentOrder[] = recentOrdersSnapshot.docs.map((document) => {
      const data = document.data();
      return {
        id: document.id,
        orderNumber: typeof data.orderNumber === "string" ? data.orderNumber : document.id,
        status: typeof data.status === "string" ? data.status : "unknown",
        paymentStatus: typeof data.paymentStatus === "string" ? data.paymentStatus : "unknown",
        total: typeof data.total === "number" && Number.isFinite(data.total) ? data.total : null,
        createdAt: timestampToString(data.createdAt),
      };
    });

    const recentActivity: AdminDashboardActivity[] = recentActivitySnapshot.docs.map((document) => {
      const data = document.data();
      return {
        id: document.id,
        type: typeof data.type === "string" ? data.type : "unknown activity",
        productName: typeof data.productName === "string" ? data.productName : null,
        quantityDifference: typeof data.quantityDifference === "number" ? data.quantityDifference : null,
        reason: typeof data.reason === "string" ? data.reason : null,
        timestamp: timestampToString(data.timestamp),
      };
    });

    return {
      totalProducts: productsCountSnapshot.data().count,
      totalOrders: ordersCountSnapshot.data().count,
      totalCustomers: customersCountSnapshot.data().count,
      pendingOrders: pendingOrdersCountSnapshot.data().count,
      lowStockProductCount: lowStock.lowStockProductCount,
      lowStockProducts: lowStock.lowStockProducts,
      recentOrders,
      recentActivity,
    };
  },
});
