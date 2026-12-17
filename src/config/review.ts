export const REVIEW_CONFIG = Object.freeze({
  maxRating: 5,
  minTitleLength: 3,
  maxTitleLength: 120,
  minCommentLength: 10,
  maxCommentLength: 2000,
  publicStatus: "approved" as const,
});
