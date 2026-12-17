import { NextResponse } from "next/server";
import { getAuth } from "firebase-admin/auth";
import { FieldValue, getFirestore, Timestamp } from "firebase-admin/firestore";
import { getFirebaseAdminApp, isFirebaseAdminConfigured } from "@/lib/firebase/admin";

async function requireAdmin(request: Request) {
  const authorization = request.headers.get("authorization");
  const token = authorization?.startsWith("Bearer ") ? authorization.slice(7) : null;
  if (!token || !isFirebaseAdminConfigured()) return null;
  const app = getFirebaseAdminApp();
  const decoded = await getAuth(app).verifyIdToken(token);
  return decoded.admin === true ? { app, uid: decoded.uid } : null;
}

function timestampToString(value: unknown): string {
  if (typeof value === "object" && value !== null && "toDate" in value) {
    return (value as { toDate: () => Date }).toDate().toISOString();
  }
  return typeof value === "string" ? value : "";
}

export async function GET(request: Request, { params }: { params: Promise<{ reviewId: string }> }) {
  const admin = await requireAdmin(request).catch(() => null);
  if (!admin) return NextResponse.json({ success: false, error: "Administrator authorization required." }, { status: 403 });

  try {
    const { reviewId } = await params;
    const firestore = getFirestore(admin.app);
    const reviewSnapshot = await firestore.collection("productReviews").doc(reviewId).get();
    if (!reviewSnapshot.exists) return NextResponse.json({ success: false, error: "Review not found." }, { status: 404 });

    const data = reviewSnapshot.data() || {};
    const productId = String(data.productId || "");
    const productSnapshot = productId ? await firestore.collection("products").doc(productId).get() : null;
    const productName = productSnapshot?.exists && typeof productSnapshot.data()?.name === "string" ? String(productSnapshot.data()?.name) : null;
    const history = Array.isArray(data.moderationHistory)
      ? data.moderationHistory.map((entry: unknown) => {
          const item = entry && typeof entry === "object" ? entry as Record<string, unknown> : {};
          return {
            status: typeof item.status === "string" ? item.status : null,
            timestamp: timestampToString(item.timestamp),
            updatedBy: typeof item.updatedBy === "string" ? item.updatedBy : null,
          };
        })
      : [];

    return NextResponse.json({
      success: true,
      review: {
        id: reviewSnapshot.id,
        productId: String(data.productId || ""),
        productName,
        userId: typeof data.userId === "string" ? data.userId : null,
        customerName: typeof data.displayName === "string" ? data.displayName : null,
        rating: typeof data.rating === "number" ? data.rating : null,
        title: typeof data.title === "string" ? data.title : "",
        comment: typeof data.comment === "string" ? data.comment : "",
        createdAt: timestampToString(data.createdAt),
        updatedAt: timestampToString(data.updatedAt),
        status: ["pending", "approved", "rejected"].includes(String(data.status)) ? String(data.status) : "pending",
        isVerifiedPurchase: typeof data.isVerifiedPurchase === "boolean" ? data.isVerifiedPurchase : null,
      },
      moderationHistory: history,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to load review.";
    return NextResponse.json({ success: false, error: message }, { status: 503 });
  }
}

export async function PUT(request: Request, { params }: { params: Promise<{ reviewId: string }> }) {
  const admin = await requireAdmin(request).catch(() => null);
  if (!admin) return NextResponse.json({ success: false, error: "Administrator authorization required." }, { status: 403 });

  try {
    const { reviewId } = await params;
    const body = await request.json() as { status?: unknown };
    const nextStatus = typeof body.status === "string" ? body.status : "";

    if (nextStatus !== "approved" && nextStatus !== "rejected") {
      return NextResponse.json({ success: false, error: "Moderation status must be approved or rejected." }, { status: 400 });
    }

    const firestore = getFirestore(admin.app);
    const reviewRef = firestore.collection("productReviews").doc(reviewId);

    await firestore.runTransaction(async (transaction) => {
      const snapshot = await transaction.get(reviewRef);
      if (!snapshot.exists) throw new Error("ReviewNotFound");

      const data = snapshot.data() || {};
      const currentStatus = String(data.status || "pending");

      const validTransition =
        (currentStatus === "pending" && (nextStatus === "approved" || nextStatus === "rejected"))
        || (currentStatus === "approved" && nextStatus === "rejected");

      if (!validTransition) {
        throw new Error(`InvalidModerationTransition:${currentStatus}:${nextStatus}`);
      }

      const timestamp = Timestamp.now();
      transaction.update(reviewRef, {
        status: nextStatus,
        updatedAt: timestamp,
        moderatedAt: timestamp,
        moderatedBy: admin.uid,
        moderationHistory: FieldValue.arrayUnion({
          status: nextStatus,
          timestamp,
          updatedBy: admin.uid,
        }),
      });
    });

    return NextResponse.json({
      success: true,
      status: nextStatus,
      message: `Review ${nextStatus}.`,
    });
  } catch (error) {
    if (error instanceof SyntaxError) return NextResponse.json({ success: false, error: "Invalid request body." }, { status: 400 });

    const message = error instanceof Error ? error.message : "";
    if (message === "ReviewNotFound") {
      return NextResponse.json({ success: false, error: "Review not found." }, { status: 404 });
    }
    if (message.startsWith("InvalidModerationTransition:")) {
      return NextResponse.json({ success: false, error: "This moderation action is invalid or duplicate.", reason: message }, { status: 409 });
    }

    return NextResponse.json({ success: false, error: "Unable to moderate review." }, { status: 500 });
  }
}
