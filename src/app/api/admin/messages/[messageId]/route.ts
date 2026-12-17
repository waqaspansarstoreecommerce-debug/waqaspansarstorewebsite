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

export async function GET(request: Request, { params }: { params: Promise<{ messageId: string }> }) {
  const admin = await requireAdmin(request).catch(() => null);
  if (!admin) return NextResponse.json({ success: false, error: "Administrator authorization required." }, { status: 403 });

  try {
    const { messageId } = await params;
    const firestore = getFirestore(admin.app);
    const snapshot = await firestore.collection("contactMessages").doc(messageId).get();
    if (!snapshot.exists) return NextResponse.json({ success: false, error: "Contact message not found." }, { status: 404 });

    const data = snapshot.data() || {};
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
      message: {
        id: snapshot.id,
        fullName: typeof data.fullName === "string" ? data.fullName : null,
        email: typeof data.email === "string" ? data.email : null,
        phone: typeof data.phone === "string" ? data.phone : null,
        subject: typeof data.subject === "string" ? data.subject : null,
        message: typeof data.message === "string" ? data.message : "",
        submittedAt: timestampToString(data.submittedAt),
        status: ["new", "read", "replied", "archived"].includes(String(data.status)) ? String(data.status) : "new",
        emailDeliveryRequested: typeof data.emailDeliveryRequested === "boolean" ? data.emailDeliveryRequested : null,
      },
      statusHistory: history,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to load contact message.";
    return NextResponse.json({ success: false, error: message }, { status: 503 });
  }
}

export async function PUT(request: Request, { params }: { params: Promise<{ messageId: string }> }) {
  const admin = await requireAdmin(request).catch(() => null);
  if (!admin) return NextResponse.json({ success: false, error: "Administrator authorization required." }, { status: 403 });

  try {
    const { messageId } = await params;
    const body = await request.json() as { status?: unknown };
    const nextStatus = typeof body.status === "string" ? body.status : "";
    if (!["new", "read", "replied", "archived"].includes(nextStatus)) {
      return NextResponse.json({ success: false, error: "Invalid contact message status." }, { status: 400 });
    }

    const firestore = getFirestore(admin.app);
    const messageRef = firestore.collection("contactMessages").doc(messageId);

    await firestore.runTransaction(async (transaction) => {
      const snapshot = await transaction.get(messageRef);
      if (!snapshot.exists) throw new Error("MessageNotFound");

      const data = snapshot.data() || {};
      const currentStatus = ["new", "read", "replied", "archived"].includes(String(data.status))
        ? String(data.status)
        : "new";

      if (currentStatus === nextStatus) {
        throw new Error(`InvalidMessageTransition:${currentStatus}:${nextStatus}`);
      }

      const allowedTransitions: Record<string, string[]> = {
        new: ["read", "archived"],
        read: ["replied", "archived"],
        replied: ["archived"],
        archived: [],
      };

      if (!allowedTransitions[currentStatus].includes(nextStatus)) {
        throw new Error(`InvalidMessageTransition:${currentStatus}:${nextStatus}`);
      }

      const timestamp = Timestamp.now();
      transaction.update(messageRef, {
        status: nextStatus,
        statusUpdatedAt: timestamp,
        statusUpdatedBy: admin.uid,
        statusHistory: FieldValue.arrayUnion({
          status: nextStatus,
          timestamp,
          updatedBy: admin.uid,
        }),
      });
    });

    return NextResponse.json({ success: true, status: nextStatus, message: `Contact message marked ${nextStatus}.` });
  } catch (error) {
    if (error instanceof SyntaxError) return NextResponse.json({ success: false, error: "Invalid request body." }, { status: 400 });
    const message = error instanceof Error ? error.message : "";
    if (message === "MessageNotFound") return NextResponse.json({ success: false, error: "Contact message not found." }, { status: 404 });
    if (message.startsWith("InvalidMessageTransition:")) {
      return NextResponse.json({ success: false, error: "This status transition is invalid or duplicate." }, { status: 409 });
    }
    return NextResponse.json({ success: false, error: "Unable to update contact message status." }, { status: 500 });
  }
}
