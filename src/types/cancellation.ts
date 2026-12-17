export type CancellationRequestStatus = "pending" | "approved" | "rejected";

export interface CancellationRequest {
  requestId: string;
  orderId: string;
  customerId: string;
  reason: string;
  status: CancellationRequestStatus;
  requestedAt: string;
  reviewedAt?: string;
  reviewedBy?: string;
  rejectionReason?: string;
}

export interface CancellationHistoryEntry {
  action: string;
  status: string;
  actorType: "customer" | "admin";
  at: string;
  reason?: string;
}

export interface CustomerCancellationRequest {
  requestId: string;
  status: CancellationRequestStatus;
  reason: string;
  requestedAt: string;
  reviewedAt: string | null;
  rejectionReason: string | null;
  history: CancellationHistoryEntry[];
}

export interface AdminCancellationRequest extends CustomerCancellationRequest {
  orderId: string;
  orderNumber: string;
  orderStatus: string;
  customer: {
    name: string;
    email: string;
    phone: string;
  };
}
