import {
  applicationDefault,
  cert,
  initializeApp,
} from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";

const ADMIN_EMAIL = "khanhameez838@gmail.com";

async function main() {
  if (process.env.CONFIRM_ADMIN_EMAIL !== ADMIN_EMAIL) {
    throw new Error(
      `Set CONFIRM_ADMIN_EMAIL=${ADMIN_EMAIL} in the local environment to confirm the target account.`,
    );
  }

  const projectId = process.env.FIREBASE_ADMIN_PROJECT_ID;
  if (!projectId) {
    throw new Error("FIREBASE_ADMIN_PROJECT_ID is required.");
  }

  const clientEmail = process.env.FIREBASE_ADMIN_CLIENT_EMAIL;
  const privateKey = process.env.FIREBASE_ADMIN_PRIVATE_KEY;
  const hasServiceAccountPart = Boolean(clientEmail || privateKey);

  if (hasServiceAccountPart && !(clientEmail && privateKey)) {
    throw new Error(
      "Both FIREBASE_ADMIN_CLIENT_EMAIL and FIREBASE_ADMIN_PRIVATE_KEY are required when using service-account credentials.",
    );
  }

  let credential;
  if (clientEmail && privateKey) {
    credential = cert({
      projectId,
      clientEmail,
      privateKey: privateKey.replace(/\\n/g, "\n"),
    });
  } else if (process.env.GOOGLE_APPLICATION_CREDENTIALS) {
    credential = applicationDefault();
  } else {
    throw new Error(
      "Configure server-only Firebase Admin service-account variables or GOOGLE_APPLICATION_CREDENTIALS.",
    );
  }

  const app = initializeApp({ credential, projectId });
  const auth = getAuth(app);
  const user = await auth.getUserByEmail(ADMIN_EMAIL);

  if (user.email?.toLowerCase() !== ADMIN_EMAIL || user.disabled) {
    throw new Error("The target Firebase Authentication account is invalid or disabled.");
  }
  if (!user.emailVerified) {
    throw new Error(
      "Verify the target account email in Firebase Authentication before granting Admin access.",
    );
  }

  const isApply = process.argv.includes("--apply");
  if (!isApply) {
    console.log(
      `Dry run passed for ${ADMIN_EMAIL}. No custom claims were changed. Re-run with --apply to set admin: true.`,
    );
    return;
  }

  await auth.setCustomUserClaims(user.uid, {
    ...(user.customClaims || {}),
    admin: true,
  });

  const updatedUser = await auth.getUser(user.uid);
  if (updatedUser.customClaims?.admin !== true) {
    throw new Error("Firebase did not confirm the Admin custom claim.");
  }

  console.log(`Admin claim verified for ${ADMIN_EMAIL}. Sign out and sign in again.`);
}

main().catch((error) => {
  const message =
    error && typeof error.message === "string"
      ? error.message
      : "Unable to configure the Admin custom claim.";
  console.error(message);
  process.exitCode = 1;
});
