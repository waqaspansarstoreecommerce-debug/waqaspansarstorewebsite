import { NextResponse } from "next/server";
import { getAuth, type DecodedIdToken } from "firebase-admin/auth";
import type { App } from "firebase-admin/app";
import { getFirebaseAdminApp, isFirebaseAdminConfigured } from "@/lib/firebase/admin";
import { adminService } from "@/services/admin.service";

function getErrorCode(error: unknown): string | undefined {
  if (typeof error !== "object" || error === null || !("code" in error)) return undefined;
  return String(error.code);
}

function getErrorName(error: unknown): string {
  return error instanceof Error ? error.name : "unknown";
}

export async function GET(request: Request) {
  const authorization = request.headers.get("authorization");
  const token = authorization?.startsWith("Bearer ") ? authorization.slice(7).trim() : "";

  if (!token) {
    return NextResponse.json(
      { success: false, error: "Sign in with an administrator account to view dashboard data." },
      { status: 401, headers: { "Cache-Control": "no-store" } },
    );
  }

  if (!isFirebaseAdminConfigured()) {
    return NextResponse.json(
      {
        success: false,
        error: "Server-side Firebase Admin configuration is missing. Set FIREBASE_ADMIN_PROJECT_ID and GOOGLE_APPLICATION_CREDENTIALS, or set FIREBASE_ADMIN_PROJECT_ID, FIREBASE_ADMIN_CLIENT_EMAIL and FIREBASE_ADMIN_PRIVATE_KEY.",
      },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  }

  let app: App;
  try {
    app = getFirebaseAdminApp();
  } catch (error) {
    console.error("Firebase Admin initialization failed for dashboard.", {
      errorName: getErrorName(error),
      code: getErrorCode(error),
    });
    return NextResponse.json(
      {
        success: false,
        error: "Dashboard data is unavailable because server-side Firebase Admin credentials could not be initialized. Check FIREBASE_ADMIN_PROJECT_ID with GOOGLE_APPLICATION_CREDENTIALS, or configure FIREBASE_ADMIN_CLIENT_EMAIL and FIREBASE_ADMIN_PRIVATE_KEY.",
      },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  }

  let decodedToken: DecodedIdToken;
  try {
    decodedToken = await getAuth(app).verifyIdToken(token);
  } catch {
    return NextResponse.json(
      { success: false, error: "Your administrator session is invalid. Sign in again." },
      { status: 401, headers: { "Cache-Control": "no-store" } },
    );
  }

  if (decodedToken.admin !== true) {
    return NextResponse.json(
      { success: false, error: "Administrator authorization is required to view dashboard data." },
      { status: 403, headers: { "Cache-Control": "no-store" } },
    );
  }

  try {
    const dashboard = await adminService.getDashboardSummary(app);
    return NextResponse.json(
      { success: true, dashboard },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    console.error("Admin dashboard data query failed.", {
      errorName: getErrorName(error),
      code: getErrorCode(error),
    });
    return NextResponse.json(
      {
        success: false,
        error: "Dashboard data could not be loaded from Firestore. Check the server logs and Firebase Admin access.",
      },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  }
}
