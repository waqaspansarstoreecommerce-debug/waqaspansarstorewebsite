import { NextResponse } from "next/server";
import { getAuth } from "firebase-admin/auth";
import { getFirestore, Timestamp, type DocumentData, type QueryDocumentSnapshot } from "firebase-admin/firestore";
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

function addressKey(address: DocumentData): string {
  return [address.province, address.city, address.area, address.buildingNumber, address.streetAddress]
    .filter((value) => typeof value === "string")
    .join("|");
}

export async function GET(request: Request, { params }: { params: Promise<{ customerId: string }> }) {
  const admin = await requireAdmin(request).catch(() => null);
  if (!admin) return NextResponse.json({ success: false, error: "Administrator authorization required." }, { status: 403 });

  try {
    const { customerId } = await params;
    if (!customerId) return NextResponse.json({ success: false, error: "Invalid customer ID." }, { status: 400 });

    const firestore = getFirestore(admin.app);
    const customerRef = firestore.collection("customers").doc(customerId);
    const customerSnapshot = await customerRef.get();
    if (!customerSnapshot.exists) return NextResponse.json({ success: false, error: "Customer not found." }, { status: 404 });

    const data = customerSnapshot.data() || {};
    let accountStatus = "missing-auth-record";
    let authEmail = null as string | null;
    let authName = null as string | null;
    try {
      const authUser = await getAuth(admin.app).getUser(customerId);
      accountStatus = authUser.disabled ? "disabled" : "active";
      authEmail = authUser.email || null;
      authName = authUser.displayName || null;
    } catch (error) {
      const code = typeof error === "object" && error !== null && "code" in error ? String(error.code) : "";
      if (!code.includes("not-found") && !code.includes("user-not-found")) throw error;
    }

    const ordersQuery = firestore.collection("orders").where("customerId", "==", customerId).orderBy("createdAt", "desc");
    const countSnapshot = await ordersQuery.count().get();
    const orderCount = countSnapshot.data().count;

    let orderTotal = 0;
    let hasOrderTotal = false;
    const addresses = new Map<string, DocumentData>();

    if (Array.isArray(data.addresses)) {
      for (const address of data.addresses) {
        if (address && typeof address === "object") {
          const key = addressKey(address as DocumentData);
          if (key) addresses.set(key, address as DocumentData);
        }
      }
    }

    let orderCursor: QueryDocumentSnapshot | null = null;
    while (true) {
      let batchQuery = ordersQuery.limit(100);
      if (orderCursor) batchQuery = batchQuery.startAfter(orderCursor);
      const batch = await batchQuery.get();
      if (batch.empty) break;

      for (const orderDocument of batch.docs) {
        const order = orderDocument.data();
        if (typeof order.total === "number") {
          orderTotal += order.total;
          hasOrderTotal = true;
        }
        if (order.deliveryAddress && typeof order.deliveryAddress === "object") {
          const address = order.deliveryAddress as DocumentData;
          const key = addressKey(address);
          if (key) addresses.set(key, address);
        }
      }

      if (batch.docs.length < 100) break;
      orderCursor = batch.docs[batch.docs.length - 1];
    }

    return NextResponse.json({
      success: true,
      customer: {
        id: customerSnapshot.id,
        uid: typeof data.uid === "string" ? data.uid : customerSnapshot.id,
        fullName: typeof data.fullName === "string" ? data.fullName : authName || "",
        email: typeof data.email === "string" ? data.email : authEmail || "",
        phone: typeof data.phone === "string" ? data.phone : null,
        whatsapp: typeof data.whatsapp === "string" ? data.whatsapp : null,
        createdAt: timestampToString(data.createdAt),
        updatedAt: timestampToString(data.updatedAt),
        role: typeof data.role === "string" ? data.role : null,
        accountStatus,
        accountStatusUpdatedAt: timestampToString(data.accountStatusUpdatedAt),
        accountStatusUpdatedBy: typeof data.accountStatusUpdatedBy === "string" ? data.accountStatusUpdatedBy : null,
      },
      addresses: Array.from(addresses.values()),
      orderSummary: {
        orderCount,
        orderTotal: hasOrderTotal ? orderTotal : null,
        currency: "PKR",
      },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to load customer.";
    return NextResponse.json({ success: false, error: message }, { status: 503 });
  }
}

export async function PUT(request: Request, { params }: { params: Promise<{ customerId: string }> }) {
  const admin = await requireAdmin(request).catch(() => null);
  if (!admin) return NextResponse.json({ success: false, error: "Administrator authorization required." }, { status: 403 });

  try {
    const { customerId } = await params;
    const body = await request.json() as { status?: unknown };
    const status = typeof body.status === "string" ? body.status : "";
    if (status !== "active" && status !== "disabled") {
      return NextResponse.json({ success: false, error: "Status must be active or disabled." }, { status: 400 });
    }

    const firestore = getFirestore(admin.app);
    const customerRef = firestore.collection("customers").doc(customerId);
    const customerSnapshot = await customerRef.get();
    if (!customerSnapshot.exists) return NextResponse.json({ success: false, error: "Customer not found." }, { status: 404 });

    await getAuth(admin.app).updateUser(customerId, { disabled: status === "disabled" });

    const timestamp = Timestamp.now();
    await firestore.runTransaction(async (transaction) => {
      transaction.update(customerRef, {
        accountStatus: status,
        accountStatusUpdatedAt: timestamp,
        accountStatusUpdatedBy: admin.uid,
        updatedAt: timestamp,
      });
    });

    return NextResponse.json({
      success: true,
      accountStatus: status,
      message: status === "disabled" ? "Customer account disabled." : "Customer account enabled.",
    });
  } catch (error) {
    if (error instanceof SyntaxError) return NextResponse.json({ success: false, error: "Invalid request body." }, { status: 400 });
    const code = typeof error === "object" && error !== null && "code" in error ? String(error.code) : "";
    if (code.includes("not-found") || code.includes("user-not-found")) {
      return NextResponse.json({ success: false, error: "Firebase customer account not found." }, { status: 404 });
    }
    return NextResponse.json({ success: false, error: "Unable to update customer account status." }, { status: 500 });
  }
}
