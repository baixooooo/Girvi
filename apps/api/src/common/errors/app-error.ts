export class AppError extends Error {
  public readonly statusCode: number;
  public readonly code: string;
  public readonly isOperational: boolean;
  public readonly details?: Array<{ message: string; field?: string; code?: string }>;

  constructor(
    message: string,
    statusCode = 500,
    code = "INTERNAL_SERVER_ERROR",
    details?: Array<{ message: string; field?: string; code?: string }>,
    isOperational = true,
  ) {
    super(message);
    this.name = this.constructor.name;
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
    this.isOperational = isOperational;
    Error.captureStackTrace(this, this.constructor);
  }
}

export class NotFoundError extends AppError {
  constructor(
    message = "Resource not found",
    details?: Array<{ message: string; field?: string }>,
  ) {
    super(message, 404, "NOT_FOUND", details);
  }
}

export class ValidationError extends AppError {
  constructor(
    message = "Validation error",
    details?: Array<{ message: string; field?: string; code?: string }>,
  ) {
    super(message, 400, "VALIDATION_ERROR", details);
  }
}
