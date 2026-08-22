import { prisma } from "@/lib/db";
import { NotFoundError } from "@/lib/errors";
import { z } from "zod";
import { UpdateHospitalSchema } from "@/lib/validations";
import { Prisma } from "@prisma/client";

export async function getHospitalById(hospitalId: string) {
  const hospital = await prisma.hospital.findUnique({
    where: { id: hospitalId },
    include: {
      _count: {
        select: {
          departments: true,
          staff: true,
          patients: true,
          visits: true,
        },
      },
    },
  });

  if (!hospital) {
    throw new NotFoundError("Hospital");
  }

  return hospital;
}

export async function getAllHospitals() {
  return prisma.hospital.findMany({
    orderBy: { createdAt: "desc" },
    include: {
      _count: {
        select: {
          departments: true,
          staff: true,
          patients: true,
          visits: true,
        },
      },
    },
  });
}

export async function updateHospital(
  hospitalId: string,
  input: z.infer<typeof UpdateHospitalSchema>
) {
  const validated = UpdateHospitalSchema.parse(input);
  await getHospitalById(hospitalId);

  return prisma.hospital.update({
    where: { id: hospitalId },
    data: {
      name: validated.name,
      logo: validated.logo,
      address: validated.address,
      phone: validated.phone,
      email: validated.email,
      website: validated.website,
      workingHours: validated.workingHours,
      services: validated.services,
      billingSettings: validated.billingSettings as Prisma.InputJsonValue,
    },
  });
}
