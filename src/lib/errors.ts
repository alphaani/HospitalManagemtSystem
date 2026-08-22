import { ApiErrorCode } from "@/types/api";

export class AppError extends Error {
  public readonly code: ApiErrorCode;
  public readonly statusCode: number;
  public readonly details?: unknown;

  constructor(message: string, code: ApiErrorCode = "INTERNAL_SERVER_ERROR", statusCode = 500, details?: unknown) {
    super(message);
    this.name = "AppError";
    this.code = code;
    this.statusCode = statusCode;
    this.details = details;
    Object.setPrototypeOf(this, new.target.prototype);
  }
}

export class ValidationError extends AppError {
  constructor(message = "Invalid input data", details?: unknown) {
    super(message, "VALIDATION_ERROR", 400, details);
    this.name = "ValidationError";
  }
}

export class NotFoundError extends AppError {
  constructor(entity = "Resource") {
    super(`${entity} not found`, "NOT_FOUND", 404);
    this.name = "NotFoundError";
  }
}

export class UnauthorizedError extends AppError {
  constructor(message = "Authentication required") {
    super(message, "UNAUTHORIZED", 401);
    this.name = "UnauthorizedError";
  }
}

export class ForbiddenError extends AppError {
  constructor(message = "You do not have permission to perform this action") {
    super(message, "FORBIDDEN", 403);
    this.name = "ForbiddenError";
  }
}

export class TenantMismatchError extends AppError {
  constructor(message = "Access denied: Cross-hospital tenant boundary violation") {
    super(message, "TENANT_MISMATCH", 403);
    this.name = "TenantMismatchError";
  }
}

export class DuplicateEntryError extends AppError {
  constructor(field = "Record", value?: string) {
    super(`${field} ${value ? `'${value}' ` : ""}already exists in this hospital`, "DUPLICATE_ENTRY", 409);
    this.name = "DuplicateEntryError";
  }
}
