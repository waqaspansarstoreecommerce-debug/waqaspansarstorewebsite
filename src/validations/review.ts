import type { ReviewSubmissionInput } from "@/types/review";

export interface ReviewValidationResult {
  success: boolean;
  fields?: Record<string, string[]>;
  value?: ReviewSubmissionInput;
}

export function validateReviewSubmission(input: ReviewSubmissionInput): ReviewValidationResult {
  const fields: Record<string, string[]> = {};
  const title = input.title.trim();
  const comment = input.comment.trim();

  if (!Number.isInteger(input.rating) || input.rating < 1 || input.rating > 5) {
    fields.rating = ["Select a rating from 1 to 5 stars."];
  }

  if (title.length < 3) fields.title = ["Review title is required."];
  if (title.length > 120) fields.title = ["Review title is too long."];

  if (comment.length < 10) fields.comment = ["Review description must contain at least 10 characters."];
  if (comment.length > 2000) fields.comment = ["Review description is too long."];

  if (Object.keys(fields).length > 0) return { success: false, fields };

  return {
    success: true,
    value: {
      productId: input.productId,
      rating: input.rating,
      title,
      comment,
    },
  };
}
