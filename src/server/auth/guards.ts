import { getSessionFromCookies } from "@/lib/auth/session";
import { JWTPayload } from "@/lib/auth/jwt";
import {
  UnauthorizedError,
  ForbiddenError,
  TenantMismatchError,
} from "@/lib/errors";
import { PermissionCode, hasPermission, SystemRole } from "@/lib/auth/permissions";
import { prisma } from "@/lib/db";
import { UserStatus } from "@prisma/client";

/**
 * requireAuth() - Retrieves and validates the authenticated session.
 * Throws UnauthorizedError if not authenticated.
 * Also verifies user is ACTIVE in the DB (prevents suspended users from using cached tokens).
 */
export async function requireAuth(): Promise<JWTPayload & { dbUser: { status: UserStatus } }> {
  const session = await getSessionFromCookies();

  if (!session?.sub) {
    throw new UnauthorizedError("Authentication required. Please sign in to continue.");
  }

  // Re-validate against DB to catch status changes since token was issued
  const dbUser = await prisma.user.findUnique({
    where: { id: session.sub },
    select: { id: true, status: true, hospitalId: true },
  });

  if (!dbUser) {
    throw new UnauthorizedError("User account not found. Please sign in again.");
  }

  if (dbUser.status !== UserStatus.ACTIVE) {
    throw new ForbiddenError(
      `Your account is currently ${dbUser.status.toLowerCase()}. Please contact your administrator.`
    );
  }

  return { ...session, dbUser };
}

/**
 * requireHospitalAccess() - Verifies the authenticated user belongs to the target hospital.
 * CRITICAL: Never trust hospitalId from the client. Always derive from session.
 */
export async function requireHospitalAccess(targetHospitalId?: string): Promise<JWTPayload & { dbUser: { status: UserStatus } }> {
  const session = await requireAuth();

  if (targetHospitalId && targetHospitalId !== session.hospitalId) {
    throw new TenantMismatchError(
      "Access denied: You cannot access records from a different hospital."
    );
  }

  return session;
}

/**
 * requirePermission() - Verifies user has a specific permission.
 * Always also calls requireHospitalAccess() to enforce tenant isolation.
 */
export async function requirePermission(
  permission: PermissionCode,
  targetHospitalId?: string
): Promise<JWTPayload & { dbUser: { status: UserStatus } }> {
  const session = await requireHospitalAccess(targetHospitalId);

  const userPerms = (session.permissions ?? []) as PermissionCode[];
  if (!hasPermission(userPerms, permission)) {
    throw new ForbiddenError(
      `Access denied: You do not have the '${permission}' permission required for this action.`
    );
  }

  return session;
}

/**
 * requireRole() - Verifies user has one of the accepted roles.
 */
export async function requireRole(
  roles: SystemRole[],
  targetHospitalId?: string
): Promise<JWTPayload & { dbUser: { status: UserStatus } }> {
  const session = await requireHospitalAccess(targetHospitalId);

  if (!roles.includes(session.role as SystemRole)) {
    throw new ForbiddenError(
      `Access denied: This action requires one of these roles: ${roles.join(", ")}.`
    );
  }

  return session;
}

/**
 * requireAnyPermission() - Verifies user has at least one of the listed permissions.
 */
export async function requireAnyPermission(
  permissions: PermissionCode[],
  targetHospitalId?: string
): Promise<JWTPayload & { dbUser: { status: UserStatus } }> {
  const session = await requireHospitalAccess(targetHospitalId);

  const userPerms = (session.permissions ?? []) as PermissionCode[];
  const hasAny = permissions.some((p) => hasPermission(userPerms, p));

  if (!hasAny) {
    throw new ForbiddenError(
      `Access denied: You need at least one of these permissions: ${permissions.join(", ")}.`
    );
  }

  return session;
}

/**
 * getHospitalIdFromSession() - Safely extracts hospitalId from session (never from client).
 * This is the ONLY approved way to get hospitalId for data queries.
 */
export async function getHospitalIdFromSession(): Promise<string> {
  const session = await requireAuth();
  return session.hospitalId;
}
