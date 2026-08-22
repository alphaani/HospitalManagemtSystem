import { NextRequest, NextResponse } from "next/server";
import { ValidationError } from "./errors";

// ─── 1. HTML / XSS Sanitization ──────────────────────────────────────────────

/**
 * Strips all HTML tags and dangerous characters from user-supplied free-text.
 * Prevents stored XSS attacks via clinical notes, diagnoses, or prescriptions.
 * Safe for server-side use — no DOM dependency.
 */
export function sanitizeHtml(input: string | null | undefined): string | null {
  if (input === null || input === undefined) return null;
  let sanitized = String(input);
  // Strip script and style blocks including inner contents
  sanitized = sanitized.replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, "");
  sanitized = sanitized.replace(/<style\b[^<]*(?:(?!<\/style>)<[^<]*)*<\/style>/gi, "");
  // Strip all other HTML tags
  sanitized = sanitized.replace(/<[^>]*>/g, "");
  // Remove javascript: protocol attempts
  sanitized = sanitized.replace(/javascript\s*:/gi, "");
  // Remove event handlers (on*)
  sanitized = sanitized.replace(/on\w+\s*=/gi, "");
  return sanitized.trim();
}

/**
 * Sanitizes an object's string fields recursively (shallow — top-level only).
 * Apply this before persisting any user-supplied free-text data to the database.
 */
export function sanitizeObject<T extends Record<string, unknown>>(obj: T): T {
  const result = { ...obj };
  for (const key of Object.keys(result)) {
    const val = result[key];
    if (typeof val === "string") {
      (result as Record<string, unknown>)[key] = sanitizeHtml(val);
    }
  }
  return result;
}

// ─── 2. Content-Type Validation ───────────────────────────────────────────────

/**
 * Validates that a mutation request (POST/PUT/PATCH) has Content-Type: application/json.
 * Prevents parse errors from non-JSON bodies causing unexpected behavior or stack leaks.
 */
export function validateContentType(req: NextRequest): void {
  const contentType = req.headers.get("content-type") || "";
  if (!contentType.includes("application/json")) {
    throw new ValidationError(
      "Invalid Content-Type. Requests must use 'application/json'."
    );
  }
}

// ─── 3. Bounded Pagination ────────────────────────────────────────────────────

const DEFAULT_MAX_LIMIT = 100;
const ABSOLUTE_MAX_LIMIT = 200;

/**
 * Clamps pagination parameters to safe, server-enforced bounds.
 * Prevents clients from requesting limit=99999 to dump entire dataset.
 */
export function boundedPagination(
  rawPage: number | string,
  rawLimit: number | string,
  maxLimit: number = DEFAULT_MAX_LIMIT
): { page: number; limit: number } {
  const page = Math.max(1, parseInt(String(rawPage), 10) || 1);
  const limit = Math.min(
    Math.max(1, parseInt(String(rawLimit), 10) || 20),
    Math.min(maxLimit, ABSOLUTE_MAX_LIMIT)
  );
  return { page, limit };
}

// ─── 4. Search Query Sanitization ────────────────────────────────────────────

const MAX_SEARCH_LENGTH = 200;

/**
 * Trims and caps search queries to prevent excessive DB processing.
 */
export function sanitizeSearchQuery(query: string | null | undefined): string {
  if (!query) return "";
  return query.trim().slice(0, MAX_SEARCH_LENGTH);
}

// ─── 5. Auth Secret Startup Guard ────────────────────────────────────────────

const FALLBACK_SECRET = "fallback-secret-change-in-production-1234567890ab";

/**
 * Throws an error if AUTH_SECRET is not configured or is the default fallback value.
 * Should be called once at app startup or in the login route.
 * Prevents JWT signing with a well-known public secret.
 */
export function assertAuthSecretConfigured(): void {
  const secret = process.env.AUTH_SECRET;
  if (process.env.NODE_ENV === "production") {
    if (!secret || secret === FALLBACK_SECRET || secret.length < 32) {
      throw new Error(
        "[SECURITY] AUTH_SECRET is not configured or is too weak. " +
          "Set a strong random secret of at least 32 characters in your environment."
      );
    }
  }
}

// ─── 6. Rate Limit Response Builder ──────────────────────────────────────────

/**
 * Builds a standardized 429 Too Many Requests response with Retry-After headers.
 */
export function rateLimitExceededResponse(retryAfterSeconds: number): NextResponse {
  return NextResponse.json(
    {
      success: false,
      error: {
        code: "RATE_LIMITED",
        message: `Too many requests. Please try again in ${retryAfterSeconds} seconds.`,
        timestamp: new Date().toISOString(),
      },
    },
    {
      status: 429,
      headers: {
        "Retry-After": String(retryAfterSeconds),
        "X-RateLimit-Limit": "10",
        "X-RateLimit-Remaining": "0",
      },
    }
  );
}

// ─── 7. CUID / UUID ID Format Validation ─────────────────────────────────────

/**
 * Validates that a route parameter looks like a valid database ID (cuid/uuid).
 * Prevents malformed IDs from causing unexpected Prisma errors.
 */
export function validateResourceId(id: string, label = "Resource ID"): void {
  if (!id || id.trim().length === 0) {
    throw new ValidationError(`${label} is required.`);
  }
  if (id.length > 36 || !/^[a-zA-Z0-9_-]+$/.test(id)) {
    throw new ValidationError(`${label} format is invalid.`);
  }
}
