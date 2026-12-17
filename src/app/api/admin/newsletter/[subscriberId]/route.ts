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

export async function GET(request: Request, { params }: { params: Promise<{ subscriberId: string }> }) {
  const admin = await requireAdmin(request).catch(() => null);
  if (!admin) return NextResponse.json({ success: false, error: "Administrator authorization required." }, { status: 403 });

  try {
    const { subscriberId } = await params;
    const firestore = getFirestore(admin.app);
    const snapshot = await firestore.collection("newsletterSubscribers").doc(subscriberId).get();
    if (!snapshot.exists) return NextResponse.json({ success: false, error: "Subscriber not found." }, { status: 404 });

    const data = snapshot.data() || {};
    const consent = data.consent && typeof data.consent === "object" ? data.consent as Record<string, unknown> : null;
    const history = Array.isArray(data.statusHistory)
      ? data.statusHistory.map((entry: unknown) => {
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
      subscriber: {
        id: snapshot.id,
        email: typeof data.email === "string" ? data.email : "",
        subscribedAt: timestampToString(data.subscribedAt),
        status: data.status === "unsubscribed" ? "unsubscribed" : "subscribed",
        consent: consent ? {
          accepted: typeof consent.accepted === "boolean" ? consent.accepted : null,
          text: typeof consent.text === "string" ? consent.text : null,
          acceptedAt: timestampToString(consent.acceptedAt),
        } : null,
      },
      statusHistory: history,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to load subscriber.";
    return NextResponse.json({ success: false, error: message }, { status: 503 });
  }
}

export async function PUT(request: Request, { params }: { params: Promise<{ subscriberId: string }> }) {
  const admin = await requireAdmin(request).catch(() => null);
  if (!admin) return NextResponse.json({ success: false, error: "Administrator authorization required." }, { status: 403 });

  try {
    const { subscriberId } = await params;
    const body = await request.json() as { status?: unknown };
    const nextStatus = typeof body.status === "string" ? body.status : "";
    if (nextStatus !== "subscribed" && nextStatus !== "unsubscribed") {
      return NextResponse.json({ success: false, error: "Status must be subscribed or unsubscribed." }, { status: 400 });
    }

    const firestore = getFirestore(admin.app);
    const subscriberRef = firestore.collection("newsletterSubscribers").doc(subscriberId);

    await firestore.runTransaction(async (transaction) => {
      const snapshot = await transaction.get(subscriberRef);
      if (!snapshot.exists) throw new Error("SubscriberNotFound");

      const currentStatus = snapshot.data()?.status === "unsubscribed" ? "unsubscribed" : "subscribed";
      if (currentStatus === nextStatus) {
        throw new Error(`InvalidSubscriptionTransition:${currentStatus}:${nextStatus}`);
      }

      const timestamp = Timestamp.now();
      transaction.update(subscriberRef, {
        status: nextStatus,
        statusHistory: FieldValue.arrayUnion({
          status: nextStatus,
          timestamp,
          updatedBy: admin.uid,
        }),
        updatedAt: timestamp,
      });

      if (nextStatus === "unsubscribed") {
        transaction.update(subscriberRef, { unsubscribedAt: timestamp, unsubscribedBy: admin.uid });
      }
    });

    return NextResponse.json({ success: true, status: nextStatus, message: `Subscriber ${nextStatus}.` });
  } catch (error) {
    if (error instanceof SyntaxError) return NextResponse.json({ success: false, error: "Invalid request body." }, { status: 400 });
    const message = error instanceof Error ? error.message : "";
    if (message === "SubscriberNotFound") return NextResponse.json({ success: false, error: "Subscriber not found." }, { status: 404 });
    if (message.startsWith("InvalidSubscriptionTransition:")) {
      return NextResponse.json({ success: false, error: "This status transition is invalid or duplicate." }, { status: 409 });
    }
    return NextResponse.json({ success: false, error: "Unable to update subscriber status." }, { status: 500 });
  }
}
