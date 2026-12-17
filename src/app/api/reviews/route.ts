import { NextResponse } from "next/server";
import { getAuth } from "firebase-admin/auth";
import { getFirestore, Timestamp } from "firebase-admin/firestore";
import { getFirebaseAdminApp } from "@/lib/firebase/admin";
import { validateReviewSubmission } from "@/validations/review";

export async function POST(request: Request) {
  try {
    const authorization = request.headers.get("authorization");
    const idToken = authorization?.startsWith("Bearer ") ? authorization.slice(7) : null;

    if (!idToken) {
      return NextResponse.json(
        { success: false, error: "Please sign in to submit a review." },
        { status: 401 },
      );
    }

    const app = getFirebaseAdminApp();
    const decoded = await getAuth(app).verifyIdToken(idToken);

    const body = await request.json() as {
      productId?: unknown;
      rating?: unknown;
      title?: unknown;
      comment?: unknown;
    };

    const validation = validateReviewSubmission({
      productId: typeof body.productId === "string" ? body.productId : "",
      rating: typeof body.rating === "number" ? body.rating : 0,
      title: typeof body.title === "string" ? body.title : "",
      comment: typeof body.comment === "string" ? body.comment : "",
    });

    if (!validation.success || !validation.value) {
      return NextResponse.json(
        { success: false, error: "Please correct the highlighted fields.", fields: validation.fields },
        { status: 400 },
      );
    }

    const firestore = getFirestore(app);
    const existingQuery = await firestore
      .collection("productReviews")
      .where("productId", "==", validation.value.productId)
      .where("userId", "==", decoded.uid)
      .limit(1)
      .get();

    if (!existingQuery.empty) {
      return NextResponse.json(
        { success: false, error: "You have already submitted a review for this product." },
        { status: 409 },
      );
    }

    const now = Timestamp.now();
    const document = await firestore.collection("productReviews").add({
      productId: validation.value.productId,
      userId: decoded.uid,
      displayName: decoded.name || decoded.email || "Customer",
      rating: validation.value.rating,
      title: validation.value.title,
      comment: validation.value.comment,
      createdAt: now,
      updatedAt: now,
      status: "pending",
      isVerifiedPurchase: false,
    });

    return NextResponse.json(
      {
        success: true,
        message: "Your review was submitted and is awaiting moderation.",
        reviewId: document.id,
      },
      { status: 201 },
    );
  } catch (error) {
    if (error instanceof SyntaxError) {
      return NextResponse.json(
        { success: false, error: "Invalid request body." },
        { status: 400 },
      );
    }

    const message = error instanceof Error ? error.message : "Unable to submit review.";

    return NextResponse.json(
      { success: false, error: message },
      { status: 500 },
    );
  }
}
