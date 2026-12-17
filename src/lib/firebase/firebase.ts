import { getApps, initializeApp } from "firebase/app";
import { connectAuthEmulator, getAuth } from "firebase/auth";
import { connectFirestoreEmulator, getFirestore } from "firebase/firestore";
import { getAnalytics, isSupported, type Analytics } from "firebase/analytics";
import { publicConfig } from "@/config/env";

const requiredVariables = [
  "NEXT_PUBLIC_FIREBASE_API_KEY",
  "NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN",
  "NEXT_PUBLIC_FIREBASE_PROJECT_ID",
  "NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET",
  "NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID",
  "NEXT_PUBLIC_FIREBASE_APP_ID",
] as const;
const missingVariables = requiredVariables.filter((name) => {
  const value = publicConfig[name];
  return !value?.trim();
});

if (missingVariables.length > 0) {
  throw new Error(
    `Firebase client configuration is incomplete. Set: ${missingVariables.join(", ")}.`,
  );
}

const firebaseConfig = {
  apiKey: publicConfig.NEXT_PUBLIC_FIREBASE_API_KEY,
  authDomain: publicConfig.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: publicConfig.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  storageBucket: publicConfig.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: publicConfig.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
  appId: publicConfig.NEXT_PUBLIC_FIREBASE_APP_ID,
  measurementId: publicConfig.NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID,
};

const app = getApps().find((existingApp) => existingApp.name === "[DEFAULT]") ??
  initializeApp(firebaseConfig);
if (app.options.projectId !== firebaseConfig.projectId) {
  throw new Error("The existing Firebase client app uses a different project ID.");
}

export const firebaseApp = app;
export const firebaseAuth = getAuth(app);
export const firestore = getFirestore(app);

const useEmulators = publicConfig.NEXT_PUBLIC_FIREBASE_EMULATOR_MODE === "true";
const isLoopbackHost = (host: string) =>
  host === "localhost" || host === "127.0.0.1" || host === "::1";
const parsePort = (name: string, value: string | undefined, fallback: number) => {
  const port = value ? Number(value) : fallback;
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error(`${name} must be a valid TCP port.`);
  }
  return port;
};

if (useEmulators) {
  if (!publicConfig.NEXT_PUBLIC_FIREBASE_PROJECT_ID?.startsWith("demo-")) {
    throw new Error(
      "Firebase emulator mode requires NEXT_PUBLIC_FIREBASE_PROJECT_ID to use a demo-* project ID.",
    );
  }

  const authHost = publicConfig.NEXT_PUBLIC_FIREBASE_AUTH_EMULATOR_HOST || "127.0.0.1";
  const firestoreHost = publicConfig.NEXT_PUBLIC_FIRESTORE_EMULATOR_HOST || "127.0.0.1";
  if (!isLoopbackHost(authHost) || !isLoopbackHost(firestoreHost)) {
    throw new Error("Firebase emulator hosts must resolve to the local machine.");
  }

  const authPort = parsePort(
    "NEXT_PUBLIC_FIREBASE_AUTH_EMULATOR_PORT",
    publicConfig.NEXT_PUBLIC_FIREBASE_AUTH_EMULATOR_PORT,
    9099,
  );
  const firestorePort = parsePort(
    "NEXT_PUBLIC_FIRESTORE_EMULATOR_PORT",
    publicConfig.NEXT_PUBLIC_FIRESTORE_EMULATOR_PORT,
    8080,
  );

  if (typeof window !== "undefined") {
    const emulatorGlobal = globalThis as typeof globalThis & {
      __waqasFirebaseEmulatorsConnected?: boolean;
    };
    if (!emulatorGlobal.__waqasFirebaseEmulatorsConnected) {
      connectAuthEmulator(firebaseAuth, `http://${authHost}:${authPort}`, {
        disableWarnings: true,
      });
      connectFirestoreEmulator(firestore, firestoreHost, firestorePort);
      emulatorGlobal.__waqasFirebaseEmulatorsConnected = true;
    }
  }
}

export async function getFirebaseAnalytics(): Promise<Analytics | null> {
  if (typeof window === "undefined" || useEmulators) return null;

  if (!(await isSupported())) return null;

  return getAnalytics(app);
}
