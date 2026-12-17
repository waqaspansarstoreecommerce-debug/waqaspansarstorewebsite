import type { CouponDiscountType, CouponStatus } from "@/types/coupon";

export interface CouponInput {
  code: string;
  discountType: CouponDiscountType;
  discountValue: number;
  minimumOrderAmount: number;
  maximumDiscountAmount: number | null;
  startDate: string;
  expiryDate: string;
  usageLimit: number | null;
  perCustomerUsageLimit: number | null;
  status: CouponStatus;
  applicableProductIds: string[];
  applicableCategoryIds: string[];
}

export interface CouponValidationResult {
  success: boolean;
  fields: Record<string, string[]>;
  value?: CouponInput;
}

export function normalizeCouponCode(code: string): string {
  return code.trim().replace(/\s+/g, "").toUpperCase();
}

export function validateCoupon(input: Partial<CouponInput>): CouponValidationResult {
  const fields: Record<string, string[]> = {};
  const code = normalizeCouponCode(typeof input.code === "string" ? input.code : "");
  const discountType = input.discountType;
  const discountValue = input.discountValue;
  const minimumOrderAmount = input.minimumOrderAmount;
  const maximumDiscountAmount = input.maximumDiscountAmount;
  const startDate = typeof input.startDate === "string" ? input.startDate.trim() : "";
  const expiryDate = typeof input.expiryDate === "string" ? input.expiryDate.trim() : "";
  const usageLimit = input.usageLimit ?? null;
  const perCustomerUsageLimit = input.perCustomerUsageLimit ?? null;
  const status = input.status;

  if (!/^[A-Z0-9_-]{3,32}$/.test(code)) fields.code = ["Coupon code must contain 3–32 letters, numbers, hyphens or underscores."];
  if (discountType !== "percentage" && discountType !== "fixed") fields.discountType = ["Discount type must be percentage or fixed."];

  if (typeof discountValue !== "number" || !Number.isFinite(discountValue) || discountValue <= 0) {
    fields.discountValue = ["Discount value must be greater than zero."];
  } else if (discountType === "percentage" && discountValue > 100) {
    fields.discountValue = ["Percentage discount cannot exceed 100."];
  }

  if (typeof minimumOrderAmount !== "number" || !Number.isFinite(minimumOrderAmount) || minimumOrderAmount < 0) {
    fields.minimumOrderAmount = ["Minimum order amount cannot be negative."];
  }

  if (discountType === "percentage") {
    if (maximumDiscountAmount !== null && (typeof maximumDiscountAmount !== "number" || !Number.isFinite(maximumDiscountAmount) || maximumDiscountAmount <= 0)) {
      fields.maximumDiscountAmount = ["Maximum discount amount must be positive or null."];
    }
  } else if (maximumDiscountAmount !== null) {
    fields.maximumDiscountAmount = ["Maximum discount amount is only applicable to percentage coupons."];
  }

  const start = startDate ? new Date(startDate) : null;
  const expiry = expiryDate ? new Date(expiryDate) : null;
  if (!start || Number.isNaN(start.getTime())) fields.startDate = ["Start date is required."];
  if (!expiry || Number.isNaN(expiry.getTime())) fields.expiryDate = ["Expiry date is required."];
  if (start && expiry && !Number.isNaN(start.getTime()) && !Number.isNaN(expiry.getTime()) && expiry.getTime() <= start.getTime()) {
    fields.expiryDate = ["Expiry date must be later than start date."];
  }

  if (usageLimit !== null && (!Number.isInteger(usageLimit) || usageLimit <= 0)) fields.usageLimit = ["Usage limit must be a positive integer or null."];
  if (perCustomerUsageLimit !== null && (!Number.isInteger(perCustomerUsageLimit) || perCustomerUsageLimit <= 0)) fields.perCustomerUsageLimit = ["Per-customer usage limit must be a positive integer or null."];
  if (!["draft", "active", "inactive", "expired"].includes(status || "")) fields.status = ["Invalid coupon status."];

  const applicableProductIds = Array.isArray(input.applicableProductIds)
    ? input.applicableProductIds.filter((value): value is string => typeof value === "string").map((value) => value.trim()).filter(Boolean)
    : [];
  const applicableCategoryIds = Array.isArray(input.applicableCategoryIds)
    ? input.applicableCategoryIds.filter((value): value is string => typeof value === "string").map((value) => value.trim()).filter(Boolean)
    : [];

  if (Object.keys(fields).length > 0) return { success: false, fields };

  return {
    success: true,
    fields: {},
    value: {
      code,
      discountType: discountType as CouponDiscountType,
      discountValue: discountValue as number,
      minimumOrderAmount: minimumOrderAmount as number,
      maximumDiscountAmount: maximumDiscountAmount ?? null,
      startDate,
      expiryDate,
      usageLimit: usageLimit ?? null,
      perCustomerUsageLimit: perCustomerUsageLimit ?? null,
      status: status as CouponStatus,
      applicableProductIds,
      applicableCategoryIds,
    },
  };
}
