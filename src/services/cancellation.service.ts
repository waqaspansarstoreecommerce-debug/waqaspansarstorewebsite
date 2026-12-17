import type { App } from "firebase-admin/app";
import {
  Timestamp,
  getFirestore,
  type DocumentSnapshot,
  type Firestore,
} from "firebase-admin/firestore";
import type {
  AdminCancellationRequest,
  CancellationHistoryEntry,
  CustomerCancellationRequest,
} from "@/types/cancellation";

const cancellableOrderStatuses = new Set(["pending", "confirmed", "processing"]);
const cancellationStatuses = new Set(["pending", "approved", "rejected"]);

export class CancellationServiceError extends Error {
  constructor(
    message: string,
    public readonly status: number,
    public readonly code: string,
  ) {
    super(message);
    this.name = "CancellationServiceError";
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function timestampToString(value: unknown): string {
  if (typeof value === "object" && value !== null && "toDate" in value) {
    const dateValue = value as { toDate: () => Date };
    return dateValue.toDate().toISOString();
  }
  return typeof value === "string" ? value : "";
}

function cancellationHistory(value: unknown): CancellationHistoryEntry[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((item) => {
    if (!isRecord(item)) return [];
    const action = typeof item.action === "string" ? item.action : "";
    const status = typeof item.status === "string" ? item.status : "";
    const actorType = item.actorType === "admin" ? "admin" : item.actorType === "customer" ? "customer" : null;
    if (!action || !status || !actorType) return [];
    return [{
      action,
      status,
      actorType,
      at: timestampToString(item.at),
      ...(typeof item.reason === "string" ? { reason: item.reason } : {}),
    }];
  });
}

function mapCustomerRequest(id: string, data: Record<string, unknown>): CustomerCancellationRequest | null {
  const status = typeof data.status === "string" ? data.status : "";
  if (!cancellationStatuses.has(status)) return null;
  return {
    requestId: id,
    status: status as CustomerCancellationRequest["status"],
    reason: typeof data.reason === "string" ? data.reason : "",
    requestedAt: timestampToString(data.requestedAt),
    reviewedAt: timestampToString(data.reviewedAt) || null,
    rejectionReason: typeof data.rejectionReason === "string" ? data.rejectionReason : null,
    history: cancellationHistory(data.history),
  };
}

function mapAdminRequest(
  id: string,
  data: Record<string, unknown>,
  orderSnapshot: DocumentSnapshot | null,
): AdminCancellationRequest | null {
  const customerRequest = mapCustomerRequest(id, data);
  if (!customerRequest) return null;

  const order = orderSnapshot?.data() || {};
  const embeddedCustomer = isRecord(order.customer) ? order.customer : {};
  return {
    ...customerRequest,
    orderId: typeof data.orderId === "string" ? data.orderId : "",
    orderNumber: String(order.orderNumber || data.orderId || ""),
    orderStatus: String(order.status || "unknown"),
    customer: {
      name: String(order.customerName || embeddedCustomer.fullName || ""),
      email: String(order.customerEmail || embeddedCustomer.email || ""),
      phone: String(order.customerPhone || embeddedCustomer.phone || ""),
    },
  };
}

function deductedQuantity(line: Record<string, unknown>): number {
  if (line.inventoryTracked !== true || !Number.isInteger(line.quantity) || Number(line.quantity) <= 0) return 0;
  const quantity = Number(line.quantity);
  if (line.backordered === false) return quantity;
  if (line.backordered !== true || !Number.isInteger(line.backorderedQuantity)) return 0;
  const backorderedQuantity = Number(line.backorderedQuantity);
  if (backorderedQuantity < 0 || backorderedQuantity > quantity) return 0;
  return quantity - backorderedQuantity;
}

export const cancellationService = Object.freeze({
  createRequest: async (app: App, orderId: string, customerId: string, reason: string) => {
    const firestore = getFirestore(app);
    const orderRef = firestore.collection("orders").doc(orderId);
    const requestRef = firestore.collection("cancellationRequests").doc();
    const requestedAt = Timestamp.now();

    await firestore.runTransaction(async (transaction) => {
      const orderSnapshot = await transaction.get(orderRef);
      if (!orderSnapshot.exists) {
        throw new CancellationServiceError("Order not found.", 404, "order-not-found");
      }

      const order = orderSnapshot.data() || {};
      if (order.customerId !== customerId) {
        throw new CancellationServiceError("Order not found or unauthorized.", 404, "order-not-found");
      }

      const status = String(order.status || "pending").toLowerCase();
      if (!cancellableOrderStatuses.has(status)) {
        throw new CancellationServiceError(
          `This order cannot be cancelled because it is ${status}.`,
          409,
          "order-not-cancellable",
        );
      }

      const existingRequests = await transaction.get(
        firestore.collection("cancellationRequests").where("orderId", "==", orderId),
      );
      const pendingRequest = existingRequests.docs.some((document) => {
        const existing = document.data();
        return existing.customerId === customerId && existing.status === "pending";
      });
      if (pendingRequest || order.cancellationRequestStatus === "pending") {
        throw new CancellationServiceError(
          "A pending cancellation request already exists for this order.",
          409,
          "duplicate-request",
        );
      }

      transaction.create(requestRef, {
        orderId,
        customerId,
        reason,
        status: "pending",
        requestedAt,
        reviewedAt: null,
        reviewedBy: null,
        rejectionReason: null,
        history: [{
          action: "submitted",
          status: "pending",
          actorType: "customer",
          actorId: customerId,
          at: requestedAt,
          reason,
        }],
      });
      transaction.update(orderRef, {
        cancellationRequestId: requestRef.id,
        cancellationRequestStatus: "pending",
      });
      transaction.set(orderRef.collection("trackingEvents").doc(), {
        orderId,
        status,
        description: "Cancellation request submitted by the customer.",
        timestamp: requestedAt,
        updatedBy: customerId,
        type: "cancellation-request",
        cancellationRequestId: requestRef.id,
      });
    });

    return {
      requestId: requestRef.id,
      status: "pending" as const,
      requestedAt: requestedAt.toDate().toISOString(),
    };
  },

  getCustomerRequests: async (
    app: App,
    orderId: string,
    customerId: string,
  ): Promise<CustomerCancellationRequest[]> => {
    const firestore = getFirestore(app);
    const snapshot = await firestore.collection("cancellationRequests")
      .where("orderId", "==", orderId)
      .get();

    return snapshot.docs
      .filter((document) => document.data().customerId === customerId)
      .map((document) => mapCustomerRequest(document.id, document.data()))
      .filter((item): item is CustomerCancellationRequest => item !== null)
      .sort((left, right) => right.requestedAt.localeCompare(left.requestedAt));
  },

  listAdminRequests: async (
    firestore: Firestore,
    options: {
      status: "all" | "pending" | "approved" | "rejected";
      search: string;
      limit: number;
      cursorId: string | null;
    },
  ) => {
    const collection = firestore.collection("cancellationRequests");
    let scanCursor: DocumentSnapshot | null = null;
    if (options.cursorId) {
      scanCursor = await collection.doc(options.cursorId).get();
      if (!scanCursor.exists) {
        throw new CancellationServiceError("Pagination cursor is no longer valid.", 400, "invalid-cursor");
      }
    }

    const search = options.search.toLowerCase();
    const page: AdminCancellationRequest[] = [];
    let lastScannedId: string | null = null;
    let reachedScanLimit = false;
    let hasMore = false;
    let scanned = 0;
    const batchSize = 100;
    const scanLimit = 500;

    while (page.length <= options.limit && scanned < scanLimit) {
      const currentBatchSize = Math.min(batchSize, scanLimit - scanned);
      let query = collection.orderBy("requestedAt", "desc").limit(currentBatchSize);
      if (scanCursor) query = query.startAfter(scanCursor);
      const snapshot = await query.get();
      if (snapshot.empty) {
        break;
      }

      const eligible = snapshot.docs.filter((document) => {
        if (options.status === "all") return true;
        return document.data().status === options.status;
      });
      const orderSnapshots = await Promise.all(eligible.map((document) => {
        const orderId = document.data().orderId;
        return typeof orderId === "string" && orderId
          ? firestore.collection("orders").doc(orderId).get()
          : Promise.resolve(null);
      }));
      const orderSnapshotByRequestId = new Map(
        eligible.map((document, index) => [document.id, orderSnapshots[index]]),
      );

      for (const document of snapshot.docs) {
        lastScannedId = document.id;
        scanned += 1;
        if (options.status !== "all" && document.data().status !== options.status) continue;

        const orderSnapshot = orderSnapshotByRequestId.get(document.id) || null;
        const item = mapAdminRequest(document.id, document.data(), orderSnapshot);
        if (!item) continue;
        if (search && !item.requestId.toLowerCase().includes(search) && !item.orderNumber.toLowerCase().includes(search)) continue;

        page.push(item);
        if (page.length > options.limit) {
          hasMore = true;
          break;
        }
      }

      if (hasMore) break;
      scanCursor = snapshot.docs[snapshot.docs.length - 1];
      if (snapshot.docs.length < currentBatchSize) {
        break;
      }
      if (scanned >= scanLimit) {
        reachedScanLimit = true;
        break;
      }
    }

    const requests = page.slice(0, options.limit);
    const lastReturned = requests[requests.length - 1];
    const nextCursor = hasMore
      ? lastReturned?.requestId || null
      : reachedScanLimit
        ? lastScannedId
        : null;

    return { requests, nextCursor };
  },

  getAdminRequest: async (firestore: Firestore, requestId: string) => {
    const requestSnapshot = await firestore.collection("cancellationRequests").doc(requestId).get();
    if (!requestSnapshot.exists) {
      throw new CancellationServiceError("Cancellation request not found.", 404, "request-not-found");
    }

    const data = requestSnapshot.data() || {};
    const orderId = typeof data.orderId === "string" ? data.orderId : "";
    const orderSnapshot = orderId ? await firestore.collection("orders").doc(orderId).get() : null;
    const request = mapAdminRequest(requestSnapshot.id, data, orderSnapshot);
    if (!request) {
      throw new CancellationServiceError("Cancellation request data is invalid.", 409, "invalid-request");
    }

    return {
      request,
      order: orderSnapshot?.exists ? {
        id: orderSnapshot.id,
        orderNumber: request.orderNumber,
        status: request.orderStatus,
        total: typeof orderSnapshot.data()?.total === "number" ? orderSnapshot.data()?.total : null,
        paymentStatus: typeof orderSnapshot.data()?.paymentStatus === "string" ? orderSnapshot.data()?.paymentStatus : "unknown",
      } : null,
    };
  },

  reviewRequest: async (
    firestore: Firestore,
    requestId: string,
    adminId: string,
    action: "approve" | "reject",
    rejectionReason?: string,
  ) => {
    const requestRef = firestore.collection("cancellationRequests").doc(requestId);
    const timestamp = Timestamp.now();
    const nextStatus = action === "approve" ? "approved" : "rejected";

    await firestore.runTransaction(async (transaction) => {
      const requestSnapshot = await transaction.get(requestRef);
      if (!requestSnapshot.exists) {
        throw new CancellationServiceError("Cancellation request not found.", 404, "request-not-found");
      }

      const request = requestSnapshot.data() || {};
      if (request.status !== "pending") {
        throw new CancellationServiceError("This cancellation request has already been processed.", 409, "already-reviewed");
      }
      const orderId = typeof request.orderId === "string" ? request.orderId : "";
      if (!orderId) {
        throw new CancellationServiceError("The cancellation request has no associated order.", 409, "invalid-order-reference");
      }

      const orderRef = firestore.collection("orders").doc(orderId);
      const orderSnapshot = await transaction.get(orderRef);
      if (!orderSnapshot.exists) {
        throw new CancellationServiceError("The associated order was not found.", 404, "order-not-found");
      }

      const order = orderSnapshot.data() || {};
      if (typeof request.customerId !== "string" || request.customerId !== order.customerId) {
        throw new CancellationServiceError("The cancellation request does not match the order owner.", 409, "ownership-mismatch");
      }

      const orderStatus = String(order.status || "pending").toLowerCase();
      if (action === "approve" && !cancellableOrderStatuses.has(orderStatus)) {
        throw new CancellationServiceError(
          `This order can no longer be cancelled because it is ${orderStatus}.`,
          409,
          "order-not-cancellable",
        );
      }

      const quantitiesByProduct = new Map<string, { quantity: number; name: string }>();
      if (action === "approve" && order.stockRestored !== true && Array.isArray(order.lines)) {
        for (const rawLine of order.lines) {
          if (!isRecord(rawLine) || typeof rawLine.productId !== "string") continue;
          const quantity = deductedQuantity(rawLine);
          if (quantity <= 0) continue;
          const existing = quantitiesByProduct.get(rawLine.productId);
          quantitiesByProduct.set(rawLine.productId, {
            quantity: (existing?.quantity || 0) + quantity,
            name: existing?.name || (typeof rawLine.name === "string" ? rawLine.name : "Product"),
          });
        }
      }

      const restocks: Array<{
        ref: FirebaseFirestore.DocumentReference;
        productId: string;
        name: string;
        previous: number;
        next: number;
      }> = [];
      for (const [productId, entry] of quantitiesByProduct) {
        const productRef = firestore.collection("products").doc(productId);
        const productSnapshot = await transaction.get(productRef);
        const product = productSnapshot.data();
        if (
          !productSnapshot.exists ||
          !product ||
          !Number.isInteger(product?.stockQuantity) ||
          Number(product?.stockQuantity) < 0
        ) {
          throw new CancellationServiceError(
            "Cancellation cannot be approved because product inventory is unavailable for restoration.",
            409,
            "inventory-unavailable",
          );
        }
        const previous = Number(product.stockQuantity);
        restocks.push({
          ref: productRef,
          productId,
          name: entry.name,
          previous,
          next: previous + entry.quantity,
        });
      }

      const history = Array.isArray(request.history) ? request.history : [];
      const historyEntry = {
        action: nextStatus,
        status: nextStatus,
        actorType: "admin",
        actorId: adminId,
        at: timestamp,
        ...(action === "reject" ? { reason: rejectionReason } : {}),
      };
      transaction.update(requestRef, {
        status: nextStatus,
        reviewedAt: timestamp,
        reviewedBy: adminId,
        rejectionReason: action === "reject" ? rejectionReason : null,
        history: [...history, historyEntry],
      });
      transaction.update(orderRef, {
        cancellationRequestStatus: nextStatus,
        ...(action === "approve" ? {
          status: "cancelled",
          updatedAt: timestamp,
          updatedBy: adminId,
          stockRestored: true,
        } : {}),
      });

      if (action === "approve") {
        for (const restock of restocks) {
          transaction.update(restock.ref, {
            stockQuantity: restock.next,
            inventoryLastUpdatedAt: timestamp,
            updatedAt: timestamp,
            updatedBy: adminId,
          });
          transaction.set(firestore.collection("inventoryMovements").doc(), {
            productId: restock.productId,
            productName: restock.name,
            previousQuantity: restock.previous,
            newQuantity: restock.next,
            quantityDifference: restock.next - restock.previous,
            reason: `Stock restored for approved cancellation ${orderId}`,
            type: "order-cancellation-restock",
            adminUid: adminId,
            timestamp,
          });
        }
      }

      transaction.set(orderRef.collection("trackingEvents").doc(), {
        orderId,
        status: action === "approve" ? "cancelled" : orderStatus,
        description: action === "approve"
          ? "Cancellation approved and order marked cancelled."
          : `Cancellation request rejected. ${rejectionReason}`,
        timestamp,
        updatedBy: adminId,
        type: action === "approve" ? "cancellation-approved" : "cancellation-rejected",
        cancellationRequestId: requestId,
      });
    });

    return { status: nextStatus };
  },

  reviewPendingRequestForOrder: async (
    firestore: Firestore,
    orderId: string,
    adminId: string,
    action: "approve" | "reject",
    rejectionReason?: string,
  ) => {
    const snapshot = await firestore.collection("cancellationRequests")
      .where("orderId", "==", orderId)
      .limit(20)
      .get();
    const pending = snapshot.docs.find((document) => document.data().status === "pending");
    if (!pending) {
      throw new CancellationServiceError(
        "No pending cancellation request exists for this order.",
        409,
        "request-not-pending",
      );
    }
    return cancellationService.reviewRequest(firestore, pending.id, adminId, action, rejectionReason);
  },
});
