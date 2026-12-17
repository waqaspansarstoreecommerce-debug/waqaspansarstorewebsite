import { NextResponse } from "next/server";
import { getAuth, type DecodedIdToken } from "firebase-admin/auth";
import type { App } from "firebase-admin/app";
import { getFirebaseAdminApp, isFirebaseAdminConfigured } from "@/lib/firebase/admin";

export async function GET(request: Request) {
  const authorization = request.headers.get("authorization");
  const idToken = authorization?.startsWith("Bearer ") ? authorization.slice(7) : null;

  if (!idToken) {
    return NextResponse.json(
      { authorized: false, reason: "unauthenticated" },
      { status: 401 },
    );
  }

  if (!isFirebaseAdminConfigured()) {
    return NextResponse.json(
      { authorized: false, reason: "admin-configuration-unavailable" },
      { status: 503 },
    );
  }

  let app: App;
  try {
    app = getFirebaseAdminApp();
  } catch (error) {
    const knownConfigurationMessages = [
      "Firebase emulator mode requires matching demo project IDs and loopback Auth/Firestore emulator hosts.",
      "The existing Firebase Admin app uses a different project ID.",
      "Firebase Admin credentials are not configured. Set FIREBASE_ADMIN_PROJECT_ID, FIREBASE_ADMIN_CLIENT_EMAIL and FIREBASE_ADMIN_PRIVATE_KEY, or GOOGLE_APPLICATION_CREDENTIALS.",
    ];
    const message =
      error instanceof Error && knownConfigurationMessages.includes(error.message)
        ? error.message
        : "Unexpected Firebase Admin SDK initialization error.";
    console.error("Firebase Admin initialization failed.", {
      errorName: error instanceof Error ? error.name : "unknown",
      message,
    });
    return NextResponse.json(
      { authorized: false, reason: "admin-configuration-unavailable" },
      { status: 503 },
    );
  }

  let decoded: DecodedIdToken;
  try {
    decoded = await getAuth(app).verifyIdToken(idToken);
  } catch (error) {
    const code =
      typeof error === "object" && error !== null && "code" in error
        ? String(error.code)
        : "unknown";
    console.error("Firebase ID token verification failed.", { code });
    return NextResponse.json(
      { authorized: false, reason: "invalid-session" },
      { status: 401 },
    );
  }

  if (decoded.admin !== true) {
    return NextResponse.json(
      { authorized: false, reason: "access-denied" },
      { status: 403 },
    );
  }

  return NextResponse.json(
    {
      authorized: true,
      uid: decoded.uid,
      email: decoded.email || null,
      displayName: decoded.name || null,
    },
  );
}
