type PublicEnv = {
  NEXT_PUBLIC_SITE_URL: string;
  NEXT_PUBLIC_FIREBASE_API_KEY?: string;
  NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN?: string;
  NEXT_PUBLIC_FIREBASE_PROJECT_ID?: string;
  NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET?: string;
  NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID?: string;
  NEXT_PUBLIC_FIREBASE_APP_ID?: string;
  NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID?: string;
  NEXT_PUBLIC_FIREBASE_EMULATOR_MODE?: string;
  NEXT_PUBLIC_FIREBASE_AUTH_EMULATOR_HOST?: string;
  NEXT_PUBLIC_FIREBASE_AUTH_EMULATOR_PORT?: string;
  NEXT_PUBLIC_FIRESTORE_EMULATOR_HOST?: string;
  NEXT_PUBLIC_FIRESTORE_EMULATOR_PORT?: string;
};

const publicEnv: PublicEnv = {
  NEXT_PUBLIC_SITE_URL:
    process.env.NEXT_PUBLIC_SITE_URL?.trim() || "http://localhost:3000",
  NEXT_PUBLIC_FIREBASE_API_KEY: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
  NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
  NEXT_PUBLIC_FIREBASE_PROJECT_ID: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
  NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID:
    process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
  NEXT_PUBLIC_FIREBASE_APP_ID: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
  NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID: process.env.NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID,
  NEXT_PUBLIC_FIREBASE_EMULATOR_MODE:
    process.env.NEXT_PUBLIC_FIREBASE_EMULATOR_MODE,
  NEXT_PUBLIC_FIREBASE_AUTH_EMULATOR_HOST:
    process.env.NEXT_PUBLIC_FIREBASE_AUTH_EMULATOR_HOST,
  NEXT_PUBLIC_FIREBASE_AUTH_EMULATOR_PORT:
    process.env.NEXT_PUBLIC_FIREBASE_AUTH_EMULATOR_PORT,
  NEXT_PUBLIC_FIRESTORE_EMULATOR_HOST:
    process.env.NEXT_PUBLIC_FIRESTORE_EMULATOR_HOST,
  NEXT_PUBLIC_FIRESTORE_EMULATOR_PORT:
    process.env.NEXT_PUBLIC_FIRESTORE_EMULATOR_PORT,
};

export const publicConfig = Object.freeze(publicEnv);

type ServerEnv = {
  CLOUDINARY_CLOUD_NAME?: string;
  CLOUDINARY_API_KEY?: string;
  CLOUDINARY_API_SECRET?: string;
};

const serverEnv: ServerEnv = {
  CLOUDINARY_CLOUD_NAME: process.env.CLOUDINARY_CLOUD_NAME,
  CLOUDINARY_API_KEY: process.env.CLOUDINARY_API_KEY,
  CLOUDINARY_API_SECRET: process.env.CLOUDINARY_API_SECRET,
};

export function getServerEnv() {
  if (typeof window !== "undefined") {
    throw new Error(
      "Private environment variables cannot be accessed from client components.",
    );
  }

  return Object.freeze({ ...serverEnv });
}

export function getMissingFirebaseVariables(): string[] {
  const names = [
    "NEXT_PUBLIC_FIREBASE_API_KEY",
    "NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN",
    "NEXT_PUBLIC_FIREBASE_PROJECT_ID",
    "NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET",
    "NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID",
    "NEXT_PUBLIC_FIREBASE_APP_ID",
  ] as const;

  return names.filter((name) => !process.env[name]?.trim());
}

export function getMissingCloudinaryVariables(): string[] {
  if (typeof window !== "undefined") return [];

  return ["CLOUDINARY_CLOUD_NAME", "CLOUDINARY_API_KEY", "CLOUDINARY_API_SECRET"].filter(
    (name) => !process.env[name]?.trim(),
  );
}

export function getEnvironmentWarnings(): string[] {
  const warnings: string[] = [];
  const missingFirebase = getMissingFirebaseVariables();
  const missingCloudinary = getMissingCloudinaryVariables();

  if (missingFirebase.length > 0) {
    warnings.push(`Firebase is not fully configured. Missing: ${missingFirebase.join(", ")}.`);
  }

  if (missingCloudinary.length > 0) {
    warnings.push(
      `Cloudinary is not fully configured. Missing: ${missingCloudinary.join(", ")}.`,
    );
  }

  return warnings;
}
