export interface AuthFieldErrors {
  [fieldName: string]: string[];
}

export function validateEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim());
}

export function validatePhone(phone: string): boolean {
  if (!phone.trim()) return true;
  const normalized = phone.replace(/[\s()-]/g, "").replace(/^0092/, "92").replace(/^0/, "92");
  return /^92(?:3\d{9}|[0-9]{10})$/.test(normalized);
}

export function validatePassword(password: string): boolean {
  return password.length >= 8 && /[A-Za-z]/.test(password) && /\d/.test(password);
}

export function validateRegistration(input: {
  fullName: string;
  email: string;
  phone: string;
  password: string;
  confirmPassword: string;
}) {
  const fields: AuthFieldErrors = {};

  if (input.fullName.trim().length < 2) fields.fullName = ["Full name is required."];
  if (!validateEmail(input.email)) fields.email = ["Enter a valid email address."];
  if (!validatePhone(input.phone)) fields.phone = ["Enter a valid Pakistani phone number."];
  if (!validatePassword(input.password)) {
    fields.password = ["Password must be at least 8 characters and include a letter and number."];
  }
  if (input.confirmPassword !== input.password) {
    fields.confirmPassword = ["Passwords do not match."];
  }

  return {
    success: Object.keys(fields).length === 0,
    fields,
  };
}
