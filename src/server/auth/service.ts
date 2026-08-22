import { prisma } from "@/lib/db";
import { verifyPassword } from "@/lib/auth/password";
import { signToken } from "@/lib/auth/jwt";
import { getRolePermissions } from "@/lib/auth/permissions";
import { logger } from "@/lib/logger";
import {
  UnauthorizedError,
  ForbiddenError,
} from "@/lib/errors";
import { UserStatus, SystemRole } from "@prisma/client";

interface LoginInput {
  email: string;
  password: string;
  ipAddress?: string;
  userAgent?: string;
}

interface LoginResult {
  token: string;
  user: {
    id: string;
    name: string;
    email: string;
    role: SystemRole;
    hospitalId: string;
    hospitalName: string;
  };
}

export async function loginUser(input: LoginInput): Promise<LoginResult> {
  const { email, password, ipAddress, userAgent } = input;

  // Find user by email - note: email is unique per hospital, but we search globally for login
  // In production with multi-hospital login, you'd scope by hospitalId or subdomain
  const user = await prisma.user.findFirst({
    where: { email: email.toLowerCase().trim() },
    include: {
      hospital: {
        select: { id: true, name: true, status: true },
      },
    },
  });

  if (!user) {
    throw new UnauthorizedError("Invalid email or password.");
  }

  // Check hospital is active
  if (user.hospital.status !== "ACTIVE") {
    throw new ForbiddenError(
      "This hospital account is currently inactive. Please contact support."
    );
  }

  // Check user status
  if (user.status === UserStatus.SUSPENDED) {
    // Audit log the blocked access attempt
    await prisma.auditLog.create({
      data: {
        hospitalId: user.hospitalId,
        userId: user.id,
        action: "LOGIN_BLOCKED_SUSPENDED",
        entity: "Auth",
        entityId: user.id,
        description: `Blocked login attempt for suspended account: ${user.email}`,
        ipAddress: ipAddress || null,
        userAgent: userAgent || null,
      },
    });
    throw new ForbiddenError(
      "Your account has been suspended. Please contact your administrator."
    );
  }

  if (user.status === UserStatus.INACTIVE) {
    // Audit log the blocked access attempt
    await prisma.auditLog.create({
      data: {
        hospitalId: user.hospitalId,
        userId: user.id,
        action: "LOGIN_BLOCKED_INACTIVE",
        entity: "Auth",
        entityId: user.id,
        description: `Blocked login attempt for inactive account: ${user.email}`,
        ipAddress: ipAddress || null,
        userAgent: userAgent || null,
      },
    });
    throw new ForbiddenError(
      "Your account is inactive. Please contact your administrator."
    );
  }

  if (user.status === UserStatus.PENDING_VERIFICATION) {
    throw new ForbiddenError(
      "Please verify your account before signing in."
    );
  }

  // Verify password
  const passwordValid = await verifyPassword(password, user.passwordHash);
  if (!passwordValid) {
    // Log failed attempt
    logger.warn("Failed login attempt", {
      hospitalId: user.hospitalId,
      userId: user.id,
      action: "LOGIN_FAILED",
      ipAddress,
    });
    throw new UnauthorizedError("Invalid email or password.");
  }

  // Build permissions from role
  const permissions = getRolePermissions(user.systemRole);

  // Create DB session record
  const session = await prisma.session.create({
    data: {
      userId: user.id,
      hospitalId: user.hospitalId,
      token: crypto.randomUUID(), // placeholder; actual token is JWT below
      ipAddress: ipAddress || null,
      userAgent: userAgent || null,
      expiresAt: new Date(Date.now() + 8 * 60 * 60 * 1000), // 8 hours
    },
  });

  // Sign JWT
  const token = await signToken({
    sub: user.id,
    hospitalId: user.hospitalId,
    email: user.email,
    name: user.name,
    role: user.systemRole,
    permissions,
    sessionId: session.id,
  });

  // Update session with actual token hash reference
  await prisma.session.update({
    where: { id: session.id },
    data: { token: session.id }, // store session ID as token reference
  });

  // Log successful login audit
  await prisma.auditLog.create({
    data: {
      hospitalId: user.hospitalId,
      userId: user.id,
      action: "LOGIN",
      entity: "Auth",
      entityId: user.id,
      description: `User ${user.name} (${user.email}) logged in successfully`,
      ipAddress: ipAddress || null,
      userAgent: userAgent || null,
    },
  });

  logger.info("User login successful", {
    hospitalId: user.hospitalId,
    userId: user.id,
    action: "LOGIN",
  });

  return {
    token,
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.systemRole,
      hospitalId: user.hospitalId,
      hospitalName: user.hospital.name,
    },
  };
}

export async function logoutUser(userId: string, sessionId: string, hospitalId: string): Promise<void> {
  // Invalidate session in DB
  await prisma.session.deleteMany({
    where: { id: sessionId, userId },
  });

  // Log logout
  await prisma.auditLog.create({
    data: {
      hospitalId,
      userId,
      action: "LOGOUT",
      entity: "Auth",
      entityId: userId,
      description: "User logged out",
    },
  });

  logger.info("User logout successful", { hospitalId, userId });
}
