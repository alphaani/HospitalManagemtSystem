import { prisma } from "@/lib/db";
import { NotFoundError, AppError } from "@/lib/errors";
import { validateTenantOwnership } from "./tenant-validator";
import { z } from "zod";
import { CreateDepartmentSchema, UpdateDepartmentSchema } from "@/lib/validations";
import { PaginationParams, PaginatedResult } from "@/types";
import { Prisma, DepartmentStatus } from "@prisma/client";

export async function getDepartmentsByHospital(
  hospitalId: string,
  params: PaginationParams & { status?: string } = {}
): Promise<PaginatedResult<unknown>> {
  const { page = 1, limit = 50, search = "", status } = params;
  const skip = (page - 1) * limit;

  const where: Prisma.DepartmentWhereInput = {
    hospitalId,
    ...(status ? { status: status as DepartmentStatus } : {}),
    ...(search
      ? {
          OR: [
            { name: { contains: search, mode: "insensitive" } },
            { description: { contains: search, mode: "insensitive" } },
          ],
        }
      : {}),
  };

  const [total, data] = await Promise.all([
    prisma.department.count({ where }),
    prisma.department.findMany({
      where,
      skip,
      take: limit,
      orderBy: { name: "asc" },
      include: {
        manager: {
          select: {
            id: true,
            fullName: true,
            staffId: true,
            professionalRole: true,
          },
        },
        _count: {
          select: {
            staff: true,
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

export async function getDepartmentById(hospitalId: string, departmentId: string) {
  const department = await prisma.department.findUnique({
    where: { id: departmentId },
    include: {
      manager: true,
      staff: {
        select: {
          id: true,
          fullName: true,
          staffId: true,
          professionalRole: true,
          status: true,
          email: true,
          phone: true,
        },
      },
      _count: {
        select: {
          staff: true,
          visits: true,
        },
      },
    },
  });

  if (!department) {
    throw new NotFoundError("Department");
  }

  validateTenantOwnership(department, hospitalId, "Department");
  return department;
}

export async function createDepartment(
  hospitalId: string,
  input: Omit<z.infer<typeof CreateDepartmentSchema>, "hospitalId">
) {
  const validated = CreateDepartmentSchema.parse({
    ...input,
    hospitalId,
  });

  return prisma.department.create({
    data: {
      hospitalId,
      name: validated.name,
      description: validated.description || null,
      status: validated.status,
      managerId: validated.managerId || null,
      permissions: validated.permissions || [],
    },
    include: {
      manager: true,
    },
  });
}

export async function updateDepartment(
  hospitalId: string,
  departmentId: string,
  input: z.infer<typeof UpdateDepartmentSchema>
) {
  const existing = await getDepartmentById(hospitalId, departmentId);
  validateTenantOwnership(existing, hospitalId, "Department");

  const validated = UpdateDepartmentSchema.parse(input);

  return prisma.department.update({
    where: { id: departmentId },
    data: {
      ...(validated.name !== undefined ? { name: validated.name } : {}),
      ...(validated.description !== undefined ? { description: validated.description } : {}),
      ...(validated.status !== undefined ? { status: validated.status } : {}),
      ...(validated.managerId !== undefined ? { managerId: validated.managerId } : {}),
      ...(validated.permissions !== undefined ? { permissions: validated.permissions } : {}),
    },
    include: {
      manager: true,
      _count: {
        select: {
          staff: true,
          visits: true,
        },
      },
    },
  });
}

export async function deleteDepartment(hospitalId: string, departmentId: string) {
  const existing = await getDepartmentById(hospitalId, departmentId);
  validateTenantOwnership(existing, hospitalId, "Department");

  // Safety checks: do not allow deletion if department has assigned staff or visits
  if (existing._count.staff > 0) {
    throw new AppError(
      `Cannot delete department '${existing.name}'. There are ${existing._count.staff} active staff member(s) assigned. Please reassign staff before deleting.`,
      "BAD_REQUEST",
      400
    );
  }

  if (existing._count.visits > 0) {
    throw new AppError(
      `Cannot delete department '${existing.name}'. There are historical clinical encounter records (${existing._count.visits}) tied to this department. Please disable the department instead.`,
      "BAD_REQUEST",
      400
    );
  }

  return prisma.department.delete({
    where: { id: departmentId },
  });
}
