import { TenantMismatchError, ValidationError } from "@/lib/errors";
import { logger } from "@/lib/logger";

/**
 * Validates that an entity belongs strictly to the requested hospital tenant.
 * Prevents Hospital A from reading, modifying, or deleting records belonging to Hospital B.
 */
export function validateTenantOwnership<T extends { hospitalId?: string | null }>(
  entity: T | null | undefined,
  expectedHospitalId: string,
  entityName = "Record"
): asserts entity is T & { hospitalId: string } {
  if (!expectedHospitalId) {
    throw new ValidationError("Hospital tenant identifier is missing in request context");
  }

  if (!entity) {
    return; // Caller will throw NotFoundError
  }

  if (entity.hospitalId && entity.hospitalId !== expectedHospitalId) {
    logger.error("SECURITY ALERT: Tenant boundary violation detected!", undefined, {
      expectedHospitalId,
      attemptedHospitalId: entity.hospitalId,
      entityName,
    });
    throw new TenantMismatchError(
      `Access Denied: Cross-hospital security boundary violation on ${entityName}`
    );
  }
}

/**
 * Helper to ensure hospitalId is always explicitly attached to where queries.
 */
export function withHospitalScope<T extends Record<string, unknown>>(
  hospitalId: string,
  filter?: T
): T & { hospitalId: string } {
  if (!hospitalId) {
    throw new ValidationError("Cannot perform hospital query without valid hospitalId context");
  }
  return {
    ...(filter as T),
    hospitalId,
  };
}
