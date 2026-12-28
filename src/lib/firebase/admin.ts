import "server-only";
import { applicationDefault, cert, getApps, initializeApp } from "firebase-admin/app";

const emulatorMode = process.env.FIREBASE_EMULATOR_MODE === "true";
const publicEmulatorMode =
  process.env.NEXT_PUBLIC_FIREBASE_EMULATOR_MODE === "true";

function isLoopbackEmulatorHost(value: string | undefined): boolean {
  if (!value) return false;
  const match = /^(localhost|127\.0\.0\.1|\[::1\]):(\d{1,5})$/.exec(value);
  if (!match) return false;
  const port = Number(match[2]);
  return Number.isInteger(port) && port > 0 && port <= 65535;
}

function isFirebaseEmulatorConfigured(): boolean {
  const projectId = process.env.FIREBASE_ADMIN_PROJECT_ID;
  return (
    emulatorMode &&
    publicEmulatorMode &&
    Boolean(projectId?.startsWith("demo-")) &&
    projectId === process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID &&
    isLoopbackEmulatorHost(process.env.FIREBASE_AUTH_EMULATOR_HOST) &&
    isLoopbackEmulatorHost(process.env.FIRESTORE_EMULATOR_HOST)
  );
}

function getExistingApp(projectId?: string) {
  const app = getApps().find((existingApp) => existingApp.name === "[DEFAULT]");
  if (
    app &&
    projectId &&
    app.options.projectId &&
    app.options.projectId !== projectId
  ) {
    throw new Error("The existing Firebase Admin app uses a different project ID.");
  }
  return app;
}

export function getFirebaseAdminApp() {
  if (emulatorMode || publicEmulatorMode) {
    if (!isFirebaseEmulatorConfigured()) {
      throw new Error(
        "Firebase emulator mode requires matching demo project IDs and loopback Auth/Firestore emulator hosts.",
      );
    }
    const projectId = process.env.FIREBASE_ADMIN_PROJECT_ID;
    const existingApp = getExistingApp(projectId);
    return existingApp ?? initializeApp({ projectId });
  }

  const existingApp = getExistingApp(process.env.FIREBASE_ADMIN_PROJECT_ID);
  if (existingApp) return existingApp;

  const projectId = process.env.FIREBASE_ADMIN_PROJECT_ID;
  const clientEmail = process.env.FIREBASE_ADMIN_CLIENT_EMAIL;
  const privateKey = process.env.FIREBASE_ADMIN_PRIVATE_KEY?.replace(/\\n/g, "\n");

  if (projectId && clientEmail && privateKey) {
    return initializeApp({
      credential: cert({ projectId, clientEmail, privateKey }),
      projectId,
    });
  }

  if (process.env.GOOGLE_APPLICATION_CREDENTIALS) {
    return initializeApp({
      credential: applicationDefault(),
      projectId,
    });
  }

  throw new Error(
    "Firebase Admin credentials are not configured. Set FIREBASE_ADMIN_PROJECT_ID, FIREBASE_ADMIN_CLIENT_EMAIL and FIREBASE_ADMIN_PRIVATE_KEY, or GOOGLE_APPLICATION_CREDENTIALS.",
  );
}

export function isFirebaseAdminConfigured(): boolean {
  if (emulatorMode || publicEmulatorMode) {
    return isFirebaseEmulatorConfigured();
  }

  return Boolean(
    (process.env.FIREBASE_ADMIN_PROJECT_ID &&
      process.env.FIREBASE_ADMIN_CLIENT_EMAIL &&
      process.env.FIREBASE_ADMIN_PRIVATE_KEY) ||
      process.env.GOOGLE_APPLICATION_CREDENTIALS,
  );
}
