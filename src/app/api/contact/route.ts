import { NextResponse } from "next/server";
import { validateContactSubmission } from "@/validations/contact";
import { contactService } from "@/services/contact.service";
import { isFirebaseAdminConfigured } from "@/lib/firebase/admin";

const recentSubmissions = new Map<string, number>();
const WINDOW_MS = 60 * 1000;
const MAX_SUBMISSIONS_PER_WINDOW = 3;

export async function POST(request: Request) {
  try {
    const body = await request.json() as {
      fullName?: unknown;
      email?: unknown;
      phone?: unknown;
      subject?: unknown;
      message?: unknown;
    };

    const validation = validateContactSubmission({
      fullName: typeof body.fullName === "string" ? body.fullName : "",
      email: typeof body.email === "string" ? body.email : "",
      phone: typeof body.phone === "string" ? body.phone : "",
      subject: typeof body.subject === "string" ? body.subject : "",
      message: typeof body.message === "string" ? body.message : "",
    });

    if (!validation.success || !validation.value) {
      return NextResponse.json(
        { success: false, error: "Please correct the highlighted fields.", fields: validation.fields },
        { status: 400 },
      );
    }

    const clientKey = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim()
      || request.headers.get("x-real-ip")
      || validation.value.email;

    const previous = recentSubmissions.get(clientKey) ?? 0;

    if (previous >= MAX_SUBMISSIONS_PER_WINDOW) {
      return NextResponse.json(
        { success: false, error: "Too many submissions. Please wait before trying again." },
        { status: 429 },
      );
    }

    recentSubmissions.set(clientKey, previous + 1);
    setTimeout(() => {
      const current = recentSubmissions.get(clientKey) ?? 0;
      if (current <= 1) recentSubmissions.delete(clientKey);
      else recentSubmissions.set(clientKey, current - 1);
    }, WINDOW_MS);

    if (!isFirebaseAdminConfigured()) {
      return NextResponse.json(
        { success: false, error: "Contact submission is not configured yet. Firebase Admin credentials are unavailable." },
        { status: 503 },
      );
    }

    const result = await contactService.submit(validation.value);

    return NextResponse.json(
      {
        success: true,
        message: "Your message was submitted successfully. Email delivery is not currently connected.",
        id: result.id,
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

    console.error("Contact submission failed", error);
    return NextResponse.json(
      { success: false, error: "Unable to submit your message. Please try again later." },
      { status: 500 },
    );
  }
}
