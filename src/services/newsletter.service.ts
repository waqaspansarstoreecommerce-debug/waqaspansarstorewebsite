import { getFirestore, Timestamp } from "firebase-admin/firestore";
import { getFirebaseAdminApp } from "@/lib/firebase/admin";
import type { NewsletterSubscriptionInput } from "@/types/newsletter";

const CONSENT_TEXT =
  "By subscribing, you agree to receive updates from WAQAS PANSAR STORE. You can unsubscribe at any time.";

export class NewsletterDuplicateError extends Error {
  constructor() {
    super("This email address is already subscribed.");
    this.name = "NewsletterDuplicateError";
  }
}

export const newsletterService = Object.freeze({
  consentText: CONSENT_TEXT,

  subscribe: async (input: NewsletterSubscriptionInput) => {
    if (!input.consent) {
      throw new Error("Consent is required before subscribing.");
    }

    const db = getFirestore(getFirebaseAdminApp());
    const subscribers = db.collection("newsletterSubscribers");
    const existing = await subscribers
      .where("emailLowercase", "==", input.email)
      .limit(1)
      .get();

    if (!existing.empty) {
      throw new NewsletterDuplicateError();
    }

    const acceptedAt = Timestamp.now();
    const document = await subscribers.add({
      email: input.email,
      emailLowercase: input.email,
      subscribedAt: acceptedAt,
      status: "subscribed",
      consent: {
        accepted: true,
        text: CONSENT_TEXT,
        acceptedAt,
      },
    });

    return { id: document.id, email: input.email, status: "subscribed" as const };
  },
});
