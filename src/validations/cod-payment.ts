export type CodCollectionRejection =
  | "cash-not-confirmed"
  | "invalid-payment-method"
  | "cancelled-order"
  | "order-not-delivered"
  | "invalid-payment-status"
  | "already-paid";

export interface CodCollectionOrder {
  paymentMethod?: unknown;
  status?: unknown;
  paymentStatus?: unknown;
}

export interface CodPaymentCollectionAuditEvent {
  orderId: string;
  eventType: "cod-cash-collected";
  paymentMethod: "cod";
  status: "paid";
  amount: number;
  adminId: string;
  timestamp: unknown;
}

export function getCodCollectionRejection(
  order: CodCollectionOrder,
  received: unknown,
  collectionExists: boolean,
): CodCollectionRejection | null {
  if (received !== true) return "cash-not-confirmed";
  if (order.paymentMethod !== "cod") return "invalid-payment-method";

  const status = typeof order.status === "string" ? order.status.toLowerCase() : "";
  if (status === "cancelled") return "cancelled-order";
  if (status !== "delivered") return "order-not-delivered";
  const paymentStatus = typeof order.paymentStatus === "string" ? order.paymentStatus.toLowerCase() : "";
  if (paymentStatus === "paid" || collectionExists) return "already-paid";
  if (paymentStatus !== "pending") return "invalid-payment-status";

  return null;
}

export function createCodPaymentCollectionAuditEvent(input: {
  orderId: string;
  adminId: string;
  timestamp: unknown;
  amount: number;
}): CodPaymentCollectionAuditEvent {
  return {
    orderId: input.orderId,
    eventType: "cod-cash-collected",
    paymentMethod: "cod",
    status: "paid",
    amount: input.amount,
    adminId: input.adminId,
    timestamp: input.timestamp,
  };
}
