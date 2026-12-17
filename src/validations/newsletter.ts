import type { NewsletterSubscriptionInput } from "@/types/newsletter";

export interface NewsletterValidationResult {
  success: true;
  value: NewsletterSubscriptionInput;
}

export interface NewsletterValidationFailure {
  success: false;
  error: string;
  fields: Record<string, string[]>;
}

export function validateNewsletterSubscription(
  input: NewsletterSubscriptionInput,
): NewsletterValidationResult | NewsletterValidationFailure {
  const normalizedEmail = input.email.trim().toLowerCase();
  const fields: Record<string, string[]> = {};

  if (!normalizedEmail) {
    fields.email = ["Email address is required."];
  } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(normalizedEmail)) {
    fields.email = ["Enter a valid email address."];
  } else if (normalizedEmail.length > 254) {
    fields.email = ["Email address is too long."];
  }

  if (input.consent !== true) {
    fields.consent = ["Consent is required before subscribing."];
  }

  if (Object.keys(fields).length > 0) {
    return {
      success: false,
      error: "Please correct the highlighted fields.",
      fields,
    };
  }

  return {
    success: true,
    value: { email: normalizedEmail, consent: true },
  };
}
