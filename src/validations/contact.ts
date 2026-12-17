import type { ContactSubmission, ContactValidationResult } from "@/types/contact";

export function validateContactSubmission(input: ContactSubmission): ContactValidationResult {
  const fields: Record<string, string[]> = {};
  const fullName = input.fullName.trim();
  const email = input.email.trim().toLowerCase();
  const phone = input.phone.trim();
  const subject = input.subject.trim();
  const message = input.message.trim();

  if (fullName.length < 2) fields.fullName = ["Full name is required."];
  if (fullName.length > 100) fields.fullName = ["Full name is too long."];

  if (!email) fields.email = ["Email address is required."];
  else if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) fields.email = ["Enter a valid email address."];

  if (phone && !/^[0+][0-9\s()-]{7,19}$/.test(phone)) fields.phone = ["Enter a valid phone number."];

  if (subject.length < 2) fields.subject = ["Subject is required."];
  if (subject.length > 160) fields.subject = ["Subject is too long."];

  if (message.length < 10) fields.message = ["Message must contain at least 10 characters."];
  if (message.length > 3000) fields.message = ["Message is too long."];

  if (Object.keys(fields).length > 0) return { success: false, fields };

  return {
    success: true,
    value: { fullName, email, phone, subject, message },
  };
}
