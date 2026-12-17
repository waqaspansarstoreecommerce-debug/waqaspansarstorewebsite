import { getFirestore } from "firebase-admin/firestore";
import { getFirebaseAdminApp } from "@/lib/firebase/admin";
import type { ProductReview, ReviewQueryOptions } from "@/types/review";

export class DuplicateReviewError extends Error {
  constructor() {
    super("You have already submitted a review for this product.");
    this.name = "DuplicateReviewError";
  }
}

export const reviewService = Object.freeze({
  listApproved: async ({ productId, limit: resultLimit = 20 }: ReviewQueryOptions): Promise<ProductReview[]> => {
    try {
      const firestore = getFirestore(getFirebaseAdminApp());
      let query = firestore
        .collection("productReviews")
        .where("status", "==", "approved")
        .limit(resultLimit);

      if (productId) {
        query = firestore
          .collection("productReviews")
          .where("productId", "==", productId)
          .where("status", "==", "approved")
          .limit(resultLimit);
      }

      const snapshot = await query.get();

      return snapshot.docs.map((document) => {
        const data = document.data();

        return {
          reviewId: document.id,
          productId: String(data.productId),
          userId: String(data.userId),
          displayName: String(data.displayName),
          rating: Number(data.rating),
          title: String(data.title ?? ""),
          comment: String(data.comment ?? ""),
          createdAt:
            typeof data.createdAt?.toDate === "function"
              ? data.createdAt.toDate().toISOString()
              : String(data.createdAt ?? ""),
          updatedAt:
            typeof data.updatedAt?.toDate === "function"
              ? data.updatedAt.toDate().toISOString()
              : String(data.updatedAt ?? ""),
          status: "approved",
          isVerifiedPurchase:
            typeof data.isVerifiedPurchase === "boolean" ? data.isVerifiedPurchase : false,
        } satisfies ProductReview;
      });
    } catch {
      return [];
    }
  },

  getApprovedStats: async ({ productId }: { productId: string }) => {
    try {
      const firestore = getFirestore(getFirebaseAdminApp());
      const snapshot = await firestore
        .collection("productReviews")
        .where("productId", "==", productId)
        .where("status", "==", "approved")
        .get();

      let ratingTotal = 0;
      let ratingCount = 0;
      const distribution: Record<number, number> = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };

      for (const document of snapshot.docs) {
        const rating = document.data().rating;
        if (typeof rating === "number" && Number.isInteger(rating) && rating >= 1 && rating <= 5) {
          ratingTotal += rating;
          ratingCount += 1;
          distribution[rating] += 1;
        }
      }

      return {
        average: ratingCount > 0 ? ratingTotal / ratingCount : null,
        count: ratingCount,
        distribution,
      };
    } catch {
      return { average: null, count: 0, distribution: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 } };
    }
  },
});
