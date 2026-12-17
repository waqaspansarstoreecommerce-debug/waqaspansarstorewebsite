export class ApplicationError extends Error {
  constructor(
    message: string,
    public readonly code = "APPLICATION_ERROR",
  ) {
    super(message);
    this.name = "ApplicationError";
  }
}

export class ApiError extends ApplicationError {
  constructor(
    message: string,
    public readonly status = 500,
  ) {
    super(message, "API_ERROR");
    this.name = "ApiError";
  }
}

export class ValidationError extends ApplicationError {
  constructor(message: string, public readonly fields: Record<string, string[]> = {}) {
    super(message, "VALIDATION_ERROR");
    this.name = "ValidationError";
  }
}

export class NotFoundError extends ApplicationError {
  constructor(message = "The requested resource was not found") {
    super(message, "NOT_FOUND");
    this.name = "NotFoundError";
  }
}

export function toPublicError(error: unknown): string {
  if (error instanceof ApplicationError) return error.message;
  return "An unexpected error occurred.";
}
