import { NextResponse } from "next/server";
import { ApiResponse, ApiErrorCode } from "@/types/api";
import { AppError } from "./errors";
import { logger } from "./logger";
import { ZodError } from "zod";

export function successResponse<T>(
  data: T,
  message?: string,
  meta?: ApiResponse["meta"],
  status = 200
): NextResponse<ApiResponse<T>> {
  return NextResponse.json(
    {
      success: true,
      message,
      data,
      meta: {
        ...meta,
        timestamp: new Date().toISOString(),
      },
    },
    { status }
  );
}

export function paginatedResponse<T>(
  items: T[],
  total: number,
  page: number,
  limit: number,
  message?: string
): NextResponse<ApiResponse<T[]>> {
  const totalPages = Math.ceil(total / limit);
  return NextResponse.json({
    success: true,
    message,
    data: items,
    meta: {
      page,
      limit,
      total,
      totalPages,
      timestamp: new Date().toISOString(),
    },
  });
}

export function errorResponse(
  error: unknown,
  hospitalId?: string
): NextResponse<ApiResponse<null>> {
  const timestamp = new Date().toISOString();

  if (error instanceof ZodError) {
    logger.warn("Validation error encountered", { hospitalId }, error);
    return NextResponse.json(
      {
        success: false,
        error: {
          code: "VALIDATION_ERROR" as ApiErrorCode,
          message: "Validation failed for provided fields",
          details: error.flatten().fieldErrors,
          timestamp,
        },
      },
      { status: 400 }
    );
  }

  if (error instanceof AppError) {
    logger.warn(
      `Handled Application Error: [${error.code}] ${error.message}`,
      { hospitalId, code: error.code, statusCode: error.statusCode }
    );
    return NextResponse.json(
      {
        success: false,
        error: {
          code: error.code,
          message: error.message,
          details: error.details,
          timestamp,
        },
      },
      { status: error.statusCode }
    );
  }

  // Unhandled / Unexpected Errors
  const err = error instanceof Error ? error : new Error(String(error));
  logger.error("Unhandled API Exception", err, { hospitalId });

  return NextResponse.json(
    {
      success: false,
      error: {
        code: "INTERNAL_SERVER_ERROR" as ApiErrorCode,
        message:
          process.env.NODE_ENV === "production"
            ? "An unexpected internal server error occurred"
            : err.message,
        timestamp,
      },
    },
    { status: 500 }
  );
}
