export interface ContactSubmission {
  fullName: string;
  email: string;
  phone: string;
  subject: string;
  message: string;
}

export interface ContactValidationResult {
  success: boolean;
  fields?: Record<string, string[]>;
  value?: ContactSubmission;
}
