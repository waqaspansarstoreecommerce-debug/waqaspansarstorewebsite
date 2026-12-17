import { NextResponse } from "next/server";
import { validateCheckout } from "@/validations/checkout";
import type { CheckoutCustomer, CheckoutAddress } from "@/types/checkout";
import { getAuth } from "firebase-admin/auth";
import { getFirebaseAdminApp, isFirebaseAdminConfigured } from "@/lib/firebase/admin";
import { orderService, OrderServiceError } from "@/services/order.service";

function bearerToken(request: Request): string | null {
  const authorization = request.headers.get("authorization");
  return authorization?.startsWith("Bearer ") ? authorization.slice(7) : null;
}

async function verifiedCustomer(request: Request) {
  const token = bearerToken(request);
  if (!token) return null;
  if (!isFirebaseAdminConfigured()) return null;
  try {
    const app = getFirebaseAdminApp();
    return await getAuth(app).verifyIdToken(token);
  } catch {
    return null;
  }
}

export async function GET(request: Request) {
  try {
    const customer = await verifiedCustomer(request);
    if (!customer) return NextResponse.json({ success: false, error: "Please sign in to view your orders." }, { status: 401 });
    const { searchParams } = new URL(request.url);
    const limit = Number(searchParams.get("limit") || "25");
    if (!Number.isInteger(limit) || limit < 1 || limit > 100) {
      return NextResponse.json({ success: false, error: "Limit must be an integer between 1 and 100." }, { status: 400 });
    }
    const cursor = searchParams.get("cursor") || undefined;
    const result = await orderService.listForCustomer(customer.uid, limit, cursor);
    return NextResponse.json({ success: true, ...result });
  } catch {
    return NextResponse.json({ success: false, error: "Unable to load orders." }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json() as {
      customer?: Partial<CheckoutCustomer>;
      address?: Partial<CheckoutAddress>;
      items?: Array<{ productSlug?: unknown; quantity?: unknown }>;
      couponCode?: unknown;
      submissionId?: unknown;
      paymentMethod?: unknown;
    };
    if (body.paymentMethod !== undefined && body.paymentMethod !== "cod") {
      return NextResponse.json({ success: false, error: "Only Cash on Delivery is accepted." }, { status: 400 });
    }
    const submissionId = typeof body.submissionId === "string" ? body.submissionId : "";
    if (!/^[A-Za-z0-9_-]{16,128}$/.test(submissionId)) {
      return NextResponse.json({ success: false, error: "A valid checkout submission identifier is required.", fields: { submissionId: ["Invalid checkout submission identifier."] } }, { status: 400 });
    }

    const items = Array.isArray(body.items)
      ? body.items.map((item) => ({
          productSlug: typeof item.productSlug === "string" ? item.productSlug : "",
          quantity: typeof item.quantity === "number" ? item.quantity : 0,
        }))
      : [];

    const validation = validateCheckout(
      {
        fullName: typeof body.customer?.fullName === "string" ? body.customer.fullName : "",
        email: typeof body.customer?.email === "string" ? body.customer.email : "",
        phone: typeof body.customer?.phone === "string" ? body.customer.phone : "",
        whatsapp: typeof body.customer?.whatsapp === "string" ? body.customer.whatsapp : undefined,
      },
      {
        province: typeof body.address?.province === "string" ? body.address.province : "",
        city: typeof body.address?.city === "string" ? body.address.city : "",
        area: typeof body.address?.area === "string" ? body.address.area : "",
        streetAddress: typeof body.address?.streetAddress === "string" ? body.address.streetAddress : "",
        buildingNumber: typeof body.address?.buildingNumber === "string" ? body.address.buildingNumber : undefined,
        deliveryInstructions: typeof body.address?.deliveryInstructions === "string" ? body.address.deliveryInstructions : undefined,
      },
      items,
    );

    if (!validation.success) {
      return NextResponse.json(
        { success: false, error: "Please correct checkout information.", fields: validation.fields },
        { status: 400 },
      );
    }

    if (!validation.value) {
      return NextResponse.json(
        { success: false, error: "Checkout information could not be prepared." },
        { status: 400 },
      );
    }

    const customer = await verifiedCustomer(request);
    if (!customer) {
      return NextResponse.json({ success: false, error: "Please sign in to place an order." }, { status: 401 });
    }

    const created = await orderService.create({
      customerId: customer.uid,
      customer: validation.value.customer,
      address: validation.value.address,
      items: validation.value.items,
      couponCode: typeof body.couponCode === "string" ? body.couponCode : undefined,
      submissionId,
    });

    return NextResponse.json({
      success: true,
      orderId: created.orderId,
      orderNumber: created.orderNumber,
      confirmationUrl: `/order-confirmation/${created.orderId}`,
      message: "Your COD order was placed successfully.",
    }, { status: 201 });
  } catch (error) {
    if (error instanceof OrderServiceError) {
      return NextResponse.json({ success: false, error: error.message, code: error.code }, { status: error.status });
    }
    if (error instanceof SyntaxError) {
      return NextResponse.json(
        { success: false, error: "Invalid request body." },
        { status: 400 },
      );
    }

    const code = typeof error === "object" && error !== null && "code" in error
      ? String(error.code)
      : "unknown";
    const name = error instanceof Error ? error.name : "Error";
    console.error("Order creation failed.", { code, name });
    return NextResponse.json(
      { success: false, error: "Unable to place the order right now. Please try again later." },
      { status: 503 },
    );
  }
}
