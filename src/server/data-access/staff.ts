import { prisma } from "@/lib/db";
import { NotFoundError, AppError } from "@/lib/errors";
import { validateTenantOwnership } from "./tenant-validator";
import { z } from "zod";
import { CreateStaffSchema, UpdateStaffSchema } from "@/lib/validations";
import { PaginationParams, PaginatedResult } from "@/types";
import { Prisma, ProfessionalRole, StaffStatus, SystemRole, UserStatus } from "@prisma/client";
import { hashPassword } from "@/lib/auth/password";

function mapProfessionalToSystemRole(profRole: ProfessionalRole): SystemRole {
  switch (profRole) {
    case "HOSPITAL_ADMIN":
      return SystemRole.HOSPITAL_ADMIN;
    case "DOCTOR":
    case "SURGEON":
      return SystemRole.DOCTOR;
    case "NURSE":
      return SystemRole.NURSE;
    case "LAB_TECHNICIAN":
      return SystemRole.LAB_TECHNICIAN;
    case "PHARMACIST":
      return SystemRole.PHARMACIST;
    case "ACCOUNTANT":
      return SystemRole.ACCOUNTANT;
    case "CASHIER":
      return SystemRole.CASHIER;
    case "DEPARTMENT_MANAGER":
      return SystemRole.DEPARTMENT_MANAGER;
    case "RECEPTIONIST":
    default:
      return SystemRole.RECEPTIONIST;
  }
}

export async function getStaffByHospital(
  hospitalId: string,
  params: PaginationParams & { departmentId?: string; role?: string; status?: string } = {}
): Promise<PaginatedResult<unknown>> {
  const { page = 1, limit = 50, search = "", departmentId, role, status } = params;
  const skip = (page - 1) * limit;

  const where: Prisma.StaffWhereInput = {
    hospitalId,
    ...(departmentId ? { departmentId } : {}),
    ...(role ? { professionalRole: role as ProfessionalRole } : {}),
    ...(status ? { status: status as StaffStatus } : {}),
    ...(search
      ? {
          OR: [
            { fullName: { contains: search, mode: "insensitive" } },
            { staffId: { contains: search, mode: "insensitive" } },
            { email: { contains: search, mode: "insensitive" } },
            { phone: { contains: search, mode: "insensitive" } },
          ],
        }
      : {}),
  };

  const [total, data] = await Promise.all([
    prisma.staff.count({ where }),
    prisma.staff.findMany({
      where,
      skip,
      take: limit,
      orderBy: { fullName: "asc" },
      include: {
        department: {
          select: {
            id: true,
            name: true,
          },
        },
        user: {
          select: {
            id: true,
            email: true,
            systemRole: true,
            status: true,
          },
        },
        _count: {
          select: {
            visits: true,
          },
        },
      },
    }),
  ]);

  return {
    data,
    pagination: {
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
      hasNextPage: page * limit < total,
      hasPrevPage: page > 1,
    },
  };
}

export async function getStaffById(hospitalId: string, staffMemberId: string) {
  const staffMember = await prisma.staff.findUnique({
    where: { id: staffMemberId },
    include: {
      department: true,
      user: {
        select: {
          id: true,
          email: true,
          systemRole: true,
          status: true,
          createdAt: true,
        },
      },
      managedDepts: {
        select: {
          id: true,
          name: true,
          status: true,
        },
      },
      _count: {
        select: {
          visits: true,
        },
      },
    },
  });

  if (!staffMember) {
    throw new NotFoundError("Staff member");
  }

  validateTenantOwnership(staffMember, hospitalId, "Staff");
  return staffMember;
}

export async function createStaff(
  hospitalId: string,
  input: z.infer<typeof CreateStaffSchema>
) {
  const validated = CreateStaffSchema.parse({
    ...input,
    hospitalId,
  });

  // Check for duplicate staff ID in this hospital
  const existingStaffId = await prisma.staff.findFirst({
    where: { hospitalId, staffId: validated.staffId },
  });
  if (existingStaffId) {
    throw new AppError(`Staff ID '${validated.staffId}' is already in use in this hospital.`, "DUPLICATE_ENTRY", 409);
  }

  // Create Staff
  const staff = await prisma.staff.create({
    data: {
      hospitalId,
      staffId: validated.staffId,
      fullName: validated.fullName,
      phone: validated.phone,
      email: validated.email.toLowerCase().trim(),
      gender: validated.gender,
      professionalRole: validated.professionalRole,
      departmentId: validated.departmentId || null,
      profilePhoto: validated.profilePhoto || null,
      status: validated.status,
    },
    include: {
      department: true,
    },
  });

  // Optionally create a linked user account for portal login
  if (validated.createAccount && validated.accountPassword) {
    const passwordHash = await hashPassword(validated.accountPassword);
    const systemRole = mapProfessionalToSystemRole(validated.professionalRole);

    const user = await prisma.user.create({
      data: {
        hospitalId,
        staffId: staff.id,
        name: validated.fullName,
        email: validated.email.toLowerCase().trim(),
        phone: validated.phone,
        passwordHash,
        systemRole,
        status: UserStatus.ACTIVE,
      },
    });

    await prisma.staff.update({
      where: { id: staff.id },
      data: { userId: user.id },
    });
  }

  return getStaffById(hospitalId, staff.id);
}

export async function updateStaff(
  hospitalId: string,
  staffMemberId: string,
  input: z.infer<typeof UpdateStaffSchema>
) {
  const existing = await getStaffById(hospitalId, staffMemberId);
  validateTenantOwnership(existing, hospitalId, "Staff");

  const validated = UpdateStaffSchema.parse(input);

  await prisma.staff.update({
    where: { id: staffMemberId },
    data: {
      ...(validated.fullName ? { fullName: validated.fullName } : {}),
      ...(validated.phone ? { phone: validated.phone } : {}),
      ...(validated.email ? { email: validated.email.toLowerCase().trim() } : {}),
      ...(validated.gender ? { gender: validated.gender } : {}),
      ...(validated.professionalRole ? { professionalRole: validated.professionalRole } : {}),
      ...(validated.departmentId !== undefined ? { departmentId: validated.departmentId } : {}),
      ...(validated.profilePhoto !== undefined ? { profilePhoto: validated.profilePhoto } : {}),
      ...(validated.status ? { status: validated.status } : {}),
    },
    include: {
      department: true,
      user: true,
    },
  });

  // If role or name or status changed and staff has linked user, sync user
  if (existing.userId) {
    const newSystemRole = validated.professionalRole
      ? mapProfessionalToSystemRole(validated.professionalRole)
      : undefined;

    let newUserStatus: UserStatus | undefined;
    if (validated.status === "TERMINATED" || validated.status === "SUSPENDED") {
      newUserStatus = UserStatus.SUSPENDED;
    } else if (validated.status === "ACTIVE") {
      newUserStatus = UserStatus.ACTIVE;
    }

    await prisma.user.update({
      where: { id: existing.userId },
      data: {
        ...(validated.fullName ? { name: validated.fullName } : {}),
        ...(validated.email ? { email: validated.email.toLowerCase().trim() } : {}),
        ...(newSystemRole ? { systemRole: newSystemRole } : {}),
        ...(newUserStatus ? { status: newUserStatus } : {}),
      },
    });
  }

  return getStaffById(hospitalId, staffMemberId);
}

export async function resetStaffPassword(
  hospitalId: string,
  staffMemberId: string,
  newPassword: string
) {
  const staff = await getStaffById(hospitalId, staffMemberId);
  validateTenantOwnership(staff, hospitalId, "Staff");

  const passwordHash = await hashPassword(newPassword);

  if (staff.userId) {
    // Update existing user password
    await prisma.user.update({
      where: { id: staff.userId },
      data: {
        passwordHash,
        status: UserStatus.ACTIVE,
      },
    });
  } else {
    // Create new login account for this staff member
    const systemRole = mapProfessionalToSystemRole(staff.professionalRole);
    const user = await prisma.user.create({
      data: {
        hospitalId,
        staffId: staff.id,
        name: staff.fullName,
        email: staff.email.toLowerCase().trim(),
        phone: staff.phone,
        passwordHash,
        systemRole,
        status: UserStatus.ACTIVE,
      },
    });

    await prisma.staff.update({
      where: { id: staff.id },
      data: { userId: user.id },
    });
  }

  return { success: true, message: `Login account credentials updated for ${staff.fullName}` };
}
