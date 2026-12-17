import type { CancellationRequest } from "@/types/cancellation";

export interface CancellationValidationResult {
  success: boolean;
  fields?: Record<string, string[]>;
  value?: Pick<CancellationRequest, "orderId" | "reason">;
}

export function validateCancellationRequest(orderId: string, reason?: string): CancellationValidationResult {
  const fields: Record<string, string[]> = {};
  const normalizedOrderId = orderId.trim();
  const normalizedReason = reason?.trim() || "";

  if (!/^[A-Za-z0-9_-]{12,128}$/.test(normalizedOrderId)) {
    fields.orderId = ["Invalid order identifier."];
  }

  if (normalizedReason.length < 3) {
    fields.reason = ["Please provide a cancellation reason."];
  } else if (normalizedReason.length > 500) {
    fields.reason = ["Cancellation reason is too long."];
  }

  if (Object.keys(fields).length > 0) return { success: false, fields };

  return {
    success: true,
    value: { orderId: normalizedOrderId, reason: normalizedReason },
  };
}
