import { prisma } from "@/lib/db";
import { z } from "zod";
import { CreateAuditLogSchema } from "@/lib/validations";
import { PaginationParams, PaginatedResult } from "@/types";
import { Prisma } from "@prisma/client";

export async function getAuditLogsByHospital(
  hospitalId: string,
  params: PaginationParams & { entity?: string; action?: string; userId?: string } = {}
): Promise<PaginatedResult<unknown>> {
  const { page = 1, limit = 50, search = "", entity, action, userId } = params;
  const skip = (page - 1) * limit;

  const where: Prisma.AuditLogWhereInput = {
    hospitalId,
    ...(entity ? { entity } : {}),
    ...(action ? { action } : {}),
    ...(userId ? { userId } : {}),
    ...(search
      ? {
          OR: [
            { action: { contains: search, mode: "insensitive" } },
            { entity: { contains: search, mode: "insensitive" } },
            { description: { contains: search, mode: "insensitive" } },
            { user: { name: { contains: search, mode: "insensitive" } } },
          ],
        }
      : {}),
  };

  const [total, data] = await Promise.all([
    prisma.auditLog.count({ where }),
    prisma.auditLog.findMany({
      where,
      skip,
      take: limit,
      orderBy: { createdAt: "desc" },
      include: {
        user: {
          select: {
            id: true,
            name: true,
            email: true,
            systemRole: true,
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

export async function logAuditEvent(
  hospitalId: string,
  input: Omit<z.infer<typeof CreateAuditLogSchema>, "hospitalId">
) {
  try {
    const validated = CreateAuditLogSchema.parse({
      ...input,
      hospitalId,
    });

    return await prisma.auditLog.create({
      data: validated,
    });
  } catch (error) {
    // Audit logging failure should not crash the main transaction, but be logged
    console.error("Failed to write audit log", error);
    return null;
  }
}
