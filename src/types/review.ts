export type ReviewStatus = "pending" | "approved" | "rejected";

export interface ProductReview {
  reviewId: string;
  productId: string;
  userId: string;
  displayName: string;
  rating: number;
  title: string;
  comment: string;
  createdAt: string;
  updatedAt: string;
  status: ReviewStatus;
  isVerifiedPurchase?: boolean;
  customerPhotoUrl?: string;
}

export interface ReviewSubmissionInput {
  productId: string;
  rating: number;
  title: string;
  comment: string;
}

export interface ReviewQueryOptions {
  productId?: string;
  status?: ReviewStatus;
  limit?: number;
}
