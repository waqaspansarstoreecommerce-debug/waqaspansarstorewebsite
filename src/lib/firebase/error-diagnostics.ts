export type FirebaseErrorCategory =
  | "credential-auth"
  | "permission-iam"
  | "missing-index-precondition"
  | "database-resource"
  | "runtime-initialization"
  | "unknown";

export type SanitizedFirebaseErrorDetails = {
  name: string;
  code: string;
  category: FirebaseErrorCategory;
  summary: "Credential/authentication error" |
    "Permission/IAM error" |
    "Missing index or failed precondition" |
    "Database/resource error" |
    "Runtime/initialization error" |
    "Unknown Firebase/Firestore error";
};

const recognizedCodes = new Set([
  "3",
  "5",
  "7",
  "9",
  "16",
  "unauthenticated",
  "permission-denied",
  "failed-precondition",
  "not-found",
  "app/invalid-credential",
  "app/invalid-project",
]);

function readCode(error: unknown): string {
  if (typeof error !== "object" || error === null) return "unknown";

  if ("code" in error) {
    const code = String(error.code);
    return recognizedCodes.has(code.toLowerCase()) ? code : "unknown";
  }

  if ("details" in error && typeof error.details === "object" && error.details !== null && "code" in error.details) {
    const code = String(error.details.code);
    return recognizedCodes.has(code.toLowerCase()) ? code : "unknown";
  }

  return "unknown";
}

function safeName(error: unknown): string {
  const name =
    error instanceof Error
      ? error.name
      : typeof error === "object" && error !== null && "name" in error
        ? String(error.name)
        : "Error";
  return /^[A-Za-z][A-Za-z0-9_-]{0,79}$/.test(name) ? name : "Error";
}

export function getSanitizedFirebaseErrorDetails(error: unknown): SanitizedFirebaseErrorDetails {
  const name = safeName(error);
  const code = readCode(error);
  const normalizedCode = code.toLowerCase();
  let category: FirebaseErrorCategory = "unknown";

  if (
    normalizedCode === "16" ||
    normalizedCode === "unauthenticated" ||
    normalizedCode === "app/invalid-credential"
  ) {
    category = "credential-auth";
  } else if (normalizedCode === "7" || normalizedCode === "permission-denied") {
    category = "permission-iam";
  } else if (normalizedCode === "9" || normalizedCode === "failed-precondition") {
    category = "missing-index-precondition";
  } else if (
    normalizedCode === "5" ||
    normalizedCode === "not-found" ||
    normalizedCode === "app/invalid-project"
  ) {
    category = "database-resource";
  } else if (/FirebaseAppError|InitializationError/.test(name)) {
    category = "runtime-initialization";
  }

  const summaries: Record<FirebaseErrorCategory, SanitizedFirebaseErrorDetails["summary"]> = {
    "credential-auth": "Credential/authentication error",
    "permission-iam": "Permission/IAM error",
    "missing-index-precondition": "Missing index or failed precondition",
    "database-resource": "Database/resource error",
    "runtime-initialization": "Runtime/initialization error",
    unknown: "Unknown Firebase/Firestore error",
  };

  return { name, code, category, summary: summaries[category] };
}
