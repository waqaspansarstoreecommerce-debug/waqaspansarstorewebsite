export type CouponDiscountType = "percentage" | "fixed";
export type CouponStatus = "draft" | "active" | "inactive" | "expired";

export interface Coupon {
  id: string;
  code: string;
  codeNormalized: string;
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
  redeemedCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface CouponPreviewInput {
  code: string;
  items: Array<{ productId: string; categoryId: string; quantity: number; unitPrice: number }>;
}

export interface CouponPreview {
  couponId: string;
  code: string;
  discountType: CouponDiscountType;
  discountAmount: number;
  eligibleSubtotal: number;
  subtotal: number;
  deliveryCharge: number;
  payableAmount: number;
}
