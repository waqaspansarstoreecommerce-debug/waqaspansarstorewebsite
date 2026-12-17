import {
  FieldValue,
  getFirestore,
  Timestamp,
  type Transaction,
} from "firebase-admin/firestore";
import { getFirebaseAdminApp } from "@/lib/firebase/admin";
import { getStoreSettings } from "@/services/store-settings.service";
import { normalizeCouponCode } from "@/validations/coupon";
import { calculateCouponDiscount } from "@/validations/coupon-pricing";
import { calculateDeliveryCharge, calculatePayableTotal } from "@/validations/checkout-pricing";
import type { CheckoutAddress, CheckoutCustomer } from "@/types/checkout";
import type { Order, OrderStatus, OrderTrackingEvent } from "@/types/order";

export class OrderServiceError extends Error {
  constructor(
    message: string,
    public code = "order-error",
    public status = 400,
  ) {
    super(message);
  }
}

export class OrderPreparationError extends OrderServiceError {}

interface CreateOrderInput {
  customerId: string;
  customer: CheckoutCustomer;
  address: CheckoutAddress;
  items: Array<{ productSlug: string; quantity: number }>;
  couponCode?: string;
  submissionId: string;
}

function timestampToString(value: unknown): string {
  if (typeof value === "object" && value !== null && "toDate" in value) {
    return (value as { toDate: () => Date }).toDate().toISOString();
  }
  return typeof value === "string" ? value : "";
}

export const orderService = Object.freeze({
  create: async (input: CreateOrderInput) => {
    const app = getFirebaseAdminApp();
    const firestore = getFirestore(app);
    const settings = await getStoreSettings();
    const now = Timestamp.now();
    const orderRef = firestore.collection("orders").doc();
    const submissionRef = firestore.collection("orderSubmissions").doc(input.submissionId);

    const result = await firestore.runTransaction(async (transaction: Transaction) => {
      const duplicate = await transaction.get(submissionRef);
      if (duplicate.exists) {
        const saved = duplicate.data() || {};
        if (typeof saved.orderId === "string" && saved.orderId) {
          throw new OrderServiceError("This checkout has already been submitted.", "duplicate-submission", 409);
        }
        throw new OrderServiceError("This checkout submission is already being processed.", "duplicate-submission", 409);
      }

      const lineResults: Array<{
        productId: string;
        productSlug: string;
        name: string;
        categoryId: string;
        quantity: number;
        unitPrice: number;
        subtotal: number;
        backordered: boolean;
        backorderedQuantity: number;
        inventoryTracked: boolean;
      }> = [];
      const stockUpdates: Array<{ ref: FirebaseFirestore.DocumentReference; update: Record<string, unknown> }> = [];

      for (const item of input.items) {
        const productQuery = await transaction.get(
          firestore.collection("products").where("slug", "==", item.productSlug).limit(1),
        );
        if (productQuery.empty) {
          throw new OrderServiceError("One or more cart products could not be verified.", "product-unavailable", 409);
        }

        const productDocument = productQuery.docs[0];
        const product = productDocument.data();
        if (product.status !== "active") {
          throw new OrderServiceError("One or more cart products are no longer available.", "product-inactive", 409);
        }
        if (typeof product.price !== "number" || !Number.isFinite(product.price) || product.price < 0) {
          throw new OrderServiceError("A trusted product price is unavailable.", "price-unavailable", 409);
        }

        const inventoryTracked = product.inventoryTracked === true;
        const stockQuantity = typeof product.stockQuantity === "number" && Number.isInteger(product.stockQuantity)
          ? product.stockQuantity
          : null;
        const allowBackorders = product.allowBackorders === true;

        if (inventoryTracked && stockQuantity === null) {
          throw new OrderServiceError("Inventory availability is not configured.", "stock-unavailable", 409);
        }

        let backordered = false;
        if (inventoryTracked) {
          if (allowBackorders) {
            if (stockQuantity! >= item.quantity) {
              stockUpdates.push({
                ref: productDocument.ref,
                update: {
                  stockQuantity: stockQuantity! - item.quantity,
                  inventoryLastUpdatedAt: now,
                  updatedAt: now,
                  updatedBy: "checkout-transaction",
                },
              });
            } else {
              backordered = true;
              stockUpdates.push({
                ref: productDocument.ref,
                update: {
                  stockQuantity: 0,
                  backorderQuantity: FieldValue.increment(stockQuantity! > 0 ? item.quantity - stockQuantity! : item.quantity),
                  inventoryLastUpdatedAt: now,
                  updatedAt: now,
                  updatedBy: "checkout-transaction",
                },
              });
            }
          } else {
            if (stockQuantity! < item.quantity) {
              throw new OrderServiceError(
                `Only ${stockQuantity} unit(s) of ${String(product.name || item.productSlug)} are available.`,
                "insufficient-stock",
                409,
              );
            }
            stockUpdates.push({
              ref: productDocument.ref,
              update: {
                stockQuantity: stockQuantity! - item.quantity,
                inventoryLastUpdatedAt: now,
                updatedAt: now,
                updatedBy: "checkout-transaction",
              },
            });
          }
        }

        const unitPrice = Math.round(product.price * 100) / 100;
        lineResults.push({
          productId: productDocument.id,
          productSlug: String(product.slug || item.productSlug),
          name: String(product.name || ""),
          categoryId: typeof product.categoryId === "string" ? product.categoryId : "",
          quantity: item.quantity,
          unitPrice,
          subtotal: Math.round(unitPrice * item.quantity * 100) / 100,
          backordered,
          backorderedQuantity: backordered ? Math.max(0, stockQuantity === null ? item.quantity : item.quantity - stockQuantity) : 0,
          inventoryTracked,
        });
      }

      const subtotal = Math.round(lineResults.reduce((sum, line) => sum + line.subtotal, 0) * 100) / 100;
      let couponPreview: {
        couponId: string;
        code: string;
        discountAmount: number;
      } | null = null;

      if (input.couponCode?.trim()) {
        const normalized = normalizeCouponCode(input.couponCode);
        if (!normalized) throw new OrderServiceError("Coupon code is invalid.", "invalid-coupon", 400);

        const couponSnapshot = await transaction.get(
          firestore.collection("coupons").where("codeNormalized", "==", normalized).limit(1),
        );
        if (couponSnapshot.empty) throw new OrderServiceError("Coupon code is not valid.", "coupon-not-found", 404);

        const couponDocument = couponSnapshot.docs[0];
        const coupon = couponDocument.data();
        const couponRef = couponDocument.ref;
        const counterRef = firestore.collection("couponUsageCounters").doc(couponDocument.id);
        const redemptionRef = firestore.collection("couponRedemptions").doc(orderRef.id);
        const counterSnapshot = await transaction.get(counterRef);
        const redemptionSnapshot = await transaction.get(redemptionRef);

        if (redemptionSnapshot.exists) throw new OrderServiceError("This checkout already redeemed a coupon.", "already-redeemed", 409);
        if (coupon.status !== "active") throw new OrderServiceError("This coupon is not active.", "coupon-inactive", 409);

        const start = typeof coupon.startDate?.toDate === "function"
          ? coupon.startDate.toDate().getTime()
          : typeof coupon.startDate === "string" ? new Date(coupon.startDate).getTime() : Number.NaN;
        const expiry = typeof coupon.expiryDate?.toDate === "function"
          ? coupon.expiryDate.toDate().getTime()
          : typeof coupon.expiryDate === "string" ? new Date(coupon.expiryDate).getTime() : Number.NaN;
        if (Number.isFinite(start) && Date.now() < start) throw new OrderServiceError("This coupon is not active yet.", "coupon-not-started", 409);
        if (Number.isFinite(expiry) && Date.now() >= expiry) throw new OrderServiceError("This coupon has expired.", "coupon-expired", 409);

        const counter = counterSnapshot.exists ? counterSnapshot.data() || {} : {};
        const globalCount = typeof counter.globalCount === "number"
          ? counter.globalCount
          : typeof coupon.redeemedCount === "number" ? coupon.redeemedCount : 0;
        const customerCounts = counter.customerCounts && typeof counter.customerCounts === "object"
          ? counter.customerCounts as Record<string, number>
          : {};

        if (typeof coupon.usageLimit === "number" && globalCount >= coupon.usageLimit) {
          throw new OrderServiceError("This coupon has reached its usage limit.", "usage-limit", 409);
        }
        if (typeof coupon.perCustomerUsageLimit === "number" &&
          Number(customerCounts[input.customerId] || 0) >= coupon.perCustomerUsageLimit) {
          throw new OrderServiceError("You have reached this coupon's usage limit.", "customer-usage-limit", 409);
        }

        const productIds = Array.isArray(coupon.applicableProductIds) ? coupon.applicableProductIds as string[] : [];
        const categoryIds = Array.isArray(coupon.applicableCategoryIds) ? coupon.applicableCategoryIds as string[] : [];
        const eligibleLines = productIds.length || categoryIds.length
          ? lineResults.filter((line) => productIds.includes(line.productId) || categoryIds.includes(line.categoryId))
          : lineResults;
        const eligibleSubtotal = eligibleLines.reduce((sum, line) => sum + line.subtotal, 0);
        const minimum = typeof coupon.minimumOrderAmount === "number" ? coupon.minimumOrderAmount : 0;
        if (eligibleSubtotal < minimum) {
          throw new OrderServiceError(`Minimum eligible order amount is PKR ${minimum.toLocaleString("en-PK")}.`, "minimum-not-met", 409);
        }

        const discountAmount = Math.round(calculateCouponDiscount({
          discountType: coupon.discountType === "fixed" ? "fixed" : "percentage",
          discountValue: typeof coupon.discountValue === "number" ? coupon.discountValue : 0,
          maximumDiscountAmount: typeof coupon.maximumDiscountAmount === "number" ? coupon.maximumDiscountAmount : null,
        }, eligibleSubtotal) * 100) / 100;
        if (discountAmount <= 0) throw new OrderServiceError("This coupon has no eligible discount.", "no-eligible-discount", 409);

        couponPreview = { couponId: couponDocument.id, code: normalized, discountAmount };
        const nextCustomerCounts = { ...customerCounts, [input.customerId]: Number(customerCounts[input.customerId] || 0) + 1 };
        transaction.set(redemptionRef, {
          couponId: couponDocument.id,
          code: normalized,
          customerId: input.customerId,
          orderId: orderRef.id,
          discountAmount,
          timestamp: now,
        });
        transaction.set(counterRef, {
          globalCount: globalCount + 1,
          customerCounts: nextCustomerCounts,
          updatedAt: now,
        }, { merge: true });
        transaction.update(couponRef, {
          redeemedCount: globalCount + 1,
          updatedAt: now,
        });
      }

      const discount = couponPreview?.discountAmount || 0;
      const deliveryCharge = calculateDeliveryCharge(
        subtotal - discount,
        settings.preferences.deliveryCharge,
        settings.preferences.freeShippingMinimum,
      );
      const total = calculatePayableTotal(subtotal, discount, deliveryCharge);
      const year = new Date().getUTCFullYear();
      const uniqueSuffix = orderRef.id.replace(/[^A-Z0-9]/gi, "").toUpperCase().slice(-8).padStart(8, "0");
      const orderNumber = `WPS-${year}-${uniqueSuffix}`;

      for (const stockUpdate of stockUpdates) {
        transaction.update(stockUpdate.ref, stockUpdate.update);
      }

      transaction.set(orderRef, {
        orderNumber,
        customerId: input.customerId,
        customerName: input.customer.fullName,
        customerEmail: input.customer.email,
        customerPhone: input.customer.phone,
        customer: {
          fullName: input.customer.fullName,
          email: input.customer.email,
          phone: input.customer.phone,
          whatsapp: input.customer.whatsapp || null,
        },
        deliveryAddress: input.address,
        status: "pending",
        paymentMethod: "cod",
        paymentStatus: "pending",
        subtotal,
        discount,
        deliveryCharge,
        total,
        currency: "PKR",
        coupon: couponPreview,
        lines: lineResults.map((line) => ({
          productId: line.productId,
          productSlug: line.productSlug,
          name: line.name,
          quantity: line.quantity,
          unitPrice: line.unitPrice,
          subtotal: line.subtotal,
          backordered: line.backordered,
          backorderedQuantity: line.backorderedQuantity,
          inventoryTracked: line.inventoryTracked,
        })),
        createdAt: now,
        updatedAt: now,
        createdBy: input.customerId,
        updatedBy: input.customerId,
        submissionId: input.submissionId,
      });

      transaction.set(submissionRef, {
        orderId: orderRef.id,
        orderNumber,
        customerId: input.customerId,
        createdAt: now,
      });

      transaction.set(orderRef.collection("trackingEvents").doc(), {
        orderId: orderRef.id,
        status: "pending",
        description: "Order placed with Cash on Delivery.",
        timestamp: now,
        updatedBy: input.customerId,
        type: "order-placed",
      });

      return { orderId: orderRef.id, orderNumber };
    });

    return result;
  },

  listForCustomer: async (customerId: string, limit = 25, cursorId?: string) => {
    const firestore = getFirestore(getFirebaseAdminApp());
    let query = firestore.collection("orders")
      .where("customerId", "==", customerId)
      .orderBy("createdAt", "desc");
    if (cursorId) {
      const cursor = await firestore.collection("orders").doc(cursorId).get();
      if (cursor.exists) query = query.startAfter(cursor);
    }
    const snapshot = await query.limit(limit + 1).get();
    const hasMore = snapshot.docs.length > limit;
    const docs = hasMore ? snapshot.docs.slice(0, limit) : snapshot.docs;
    return {
      orders: docs.map((document) => {
        const data = document.data();
        return {
          id: document.id,
          orderNumber: String(data.orderNumber || document.id),
          customerId,
          customerName: typeof data.customerName === "string" ? data.customerName : undefined,
          customerEmail: typeof data.customerEmail === "string" ? data.customerEmail : undefined,
          customerPhone: typeof data.customerPhone === "string" ? data.customerPhone : undefined,
          status: String(data.status || "pending") as OrderStatus,
          paymentMethod: "cod" as const,
          paymentStatus: data.paymentStatus === "paid" ? "paid" as const : "pending" as const,
          createdAt: timestampToString(data.createdAt),
          lines: Array.isArray(data.lines) ? data.lines : [],
          deliveryAddress: data.deliveryAddress || {},
          subtotal: typeof data.subtotal === "number" ? data.subtotal : 0,
          discount: typeof data.discount === "number" ? data.discount : 0,
          deliveryCharge: typeof data.deliveryCharge === "number" ? data.deliveryCharge : 0,
          total: typeof data.total === "number" ? data.total : 0,
          currency: "PKR" as const,
        } satisfies Order;
      }),
      nextCursor: hasMore && docs.length ? docs[docs.length - 1].id : null,
    };
  },

  getOwnedById: async (orderId: string, customerId: string): Promise<Order | null> => {
    const firestore = getFirestore(getFirebaseAdminApp());
    const document = await firestore.collection("orders").doc(orderId).get();
    if (!document.exists) return null;
    const data = document.data() || {};
    if (data.customerId !== customerId) return null;
    return {
      id: document.id,
      orderNumber: String(data.orderNumber || document.id),
      customerId,
      status: String(data.status || "pending") as OrderStatus,
      paymentMethod: "cod",
      paymentStatus: data.paymentStatus === "paid" ? "paid" : "pending",
      createdAt: timestampToString(data.createdAt),
      lines: Array.isArray(data.lines) ? data.lines : [],
      deliveryAddress: data.deliveryAddress || {},
      subtotal: typeof data.subtotal === "number" ? data.subtotal : 0,
      discount: typeof data.discount === "number" ? data.discount : 0,
      deliveryCharge: typeof data.deliveryCharge === "number" ? data.deliveryCharge : 0,
      total: typeof data.total === "number" ? data.total : 0,
      currency: "PKR",
    };
  },

  getOwnedTrackingEvents: async (orderId: string, customerId: string): Promise<OrderTrackingEvent[]> => {
    const firestore = getFirestore(getFirebaseAdminApp());
    const order = await firestore.collection("orders").doc(orderId).get();
    if (!order.exists || order.data()?.customerId !== customerId) return [];
    const snapshot = await firestore.collection("orders").doc(orderId).collection("trackingEvents").orderBy("timestamp", "asc").get();
    return snapshot.docs.map((document) => {
      const data = document.data();
      return {
        eventId: document.id,
        orderId,
        status: String(data.status || "pending") as OrderStatus,
        description: String(data.description || ""),
        timestamp: timestampToString(data.timestamp),
        updatedBy: String(data.updatedBy || ""),
      };
    });
  },

  getConfirmedById: async (orderId: string, customerId: string) => {
    const order = await orderService.getOwnedById(orderId, customerId);
    if (!order) throw new OrderPreparationError("Order not found or unauthorized.", "order-not-found", 404);
    return order;
  },

  prepare: async () => {
    throw new OrderPreparationError("Use the secure order creation API.", "order-api-required", 503);
  },
});
