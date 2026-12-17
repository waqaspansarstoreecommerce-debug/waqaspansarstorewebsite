import { NextResponse } from "next/server";
import { validateNewsletterSubscription } from "@/validations/newsletter";
import { NewsletterDuplicateError, newsletterService } from "@/services/newsletter.service";
import { isFirebaseAdminConfigured } from "@/lib/firebase/admin";

export async function POST(request: Request) {
  try {
    const body = await request.json() as { email?: unknown; consent?: unknown };
    const validation = validateNewsletterSubscription({
      email: typeof body.email === "string" ? body.email : "",
      consent: body.consent === true,
    });

    if (!validation.success) {
      return NextResponse.json(
        { error: validation.error, fields: validation.fields },
        { status: 400 },
      );
    }

    if (!isFirebaseAdminConfigured()) {
      return NextResponse.json(
        { success: false, error: "Newsletter subscription is not configured yet. Firebase Admin credentials are unavailable." },
        { status: 503 },
      );
    }

    const subscriber = await newsletterService.subscribe(validation.value);

    return NextResponse.json(
      { success: true, message: "Subscription saved successfully.", subscriber },
      { status: 201 },
    );
  } catch (error) {
    if (error instanceof NewsletterDuplicateError) {
      return NextResponse.json(
        { success: false, error: error.message },
        { status: 409 },
      );
    }

    if (error instanceof SyntaxError) {
      return NextResponse.json(
        { success: false, error: "Invalid request body." },
        { status: 400 },
      );
    }

    console.error("Newsletter subscription failed", error);
    return NextResponse.json(
      { success: false, error: "Unable to save your subscription. Please try again later." },
      { status: 500 },
    );
  }
}
