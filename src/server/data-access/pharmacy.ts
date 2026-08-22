import { prisma } from "@/lib/db";
import { AppError, NotFoundError } from "@/lib/errors";
import { validateTenantOwnership } from "./tenant-validator";
import { z } from "zod";
import {
  AcceptPrescriptionSchema,
  DispensePrescriptionSchema,
  CancelPrescriptionSchema,
} from "@/lib/validations";
import { PrescriptionStatus, Prisma } from "@prisma/client";
import { PaginationParams, PaginatedResult } from "@/types";
import { createNotification } from "./notifications";

// Authorized Patient fields for pharmacy
const PHARMACY_PATIENT_SELECT = {
  id: true,
  patientId: true,
  fullName: true,
  gender: true,
  dateOfBirth: true,
  phone: true,
  medicalHistory: true, // For drug allergy verification
};

const PRESCRIPTION_INCLUDE = {
  patient: { select: PHARMACY_PATIENT_SELECT },
  prescribedBy: {
    select: {
      id: true,
      staffId: true,
      fullName: true,
      professionalRole: true,
      department: { select: { id: true, name: true } },
      userId: true,
    },
  },
  dispensedBy: {
    select: {
      id: true,
      staffId: true,
      fullName: true,
      professionalRole: true,
    },
  },
  consultation: {
    select: {
      id: true,
      visitId: true,
      diagnosis: true,
    },
  },
  items: {
    orderBy: { createdAt: "asc" as const },
  },
} satisfies Prisma.PrescriptionInclude;

// ─── Query Prescriptions Queue ────────────────────────────────────────────────

export async function getPrescriptionsQueue(
  hospitalId: string,
  params: PaginationParams & { status?: string; patientId?: string } = {}
): Promise<PaginatedResult<unknown>> {
  const { page = 1, limit = 50, search = "", status, patientId } = params;
  const skip = (page - 1) * limit;

  let statusFilter: Prisma.EnumPrescriptionStatusFilter | undefined;
  if (status && status !== "ALL") {
    if (status === "ACTIVE_OR_PENDING") {
      statusFilter = { in: [PrescriptionStatus.PENDING, PrescriptionStatus.ACTIVE, PrescriptionStatus.PROCESSING] };
    } else {
      statusFilter = { equals: status as PrescriptionStatus };
    }
  }

  const where: Prisma.PrescriptionWhereInput = {
    hospitalId,
    ...(statusFilter ? { status: statusFilter } : {}),
    ...(patientId ? { patientId } : {}),
    ...(search
      ? {
          OR: [
            { patient: { fullName: { contains: search, mode: "insensitive" } } },
            { patient: { patientId: { contains: search, mode: "insensitive" } } },
            { items: { some: { drugName: { contains: search, mode: "insensitive" } } } },
          ],
        }
      : {}),
  };

  const [total, data] = await Promise.all([
    prisma.prescription.count({ where }),
    prisma.prescription.findMany({
      where,
      skip,
      take: limit,
      orderBy: { createdAt: "desc" },
      include: PRESCRIPTION_INCLUDE,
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

// ─── Get Single Prescription by ID ───────────────────────────────────────────

export async function getPrescriptionById(hospitalId: string, prescriptionId: string) {
  const prescription = await prisma.prescription.findUnique({
    where: { id: prescriptionId },
    include: PRESCRIPTION_INCLUDE,
  });

  if (!prescription) throw new NotFoundError("Prescription order");
  validateTenantOwnership(prescription, hospitalId, "Prescription order");
  return prescription;
}

// ─── Pharmacy Workstation KPI Counters ────────────────────────────────────────

export async function getPharmacyDashboardStats(hospitalId: string) {
  const [pending, processing, partiallyDispensed, dispensedToday] = await Promise.all([
    prisma.prescription.count({
      where: {
        hospitalId,
        status: { in: [PrescriptionStatus.PENDING, PrescriptionStatus.ACTIVE] },
      },
    }),
    prisma.prescription.count({
      where: { hospitalId, status: PrescriptionStatus.PROCESSING },
    }),
    prisma.prescription.count({
      where: { hospitalId, status: PrescriptionStatus.PARTIALLY_DISPENSED },
    }),
    prisma.prescription.count({
      where: {
        hospitalId,
        status: PrescriptionStatus.DISPENSED,
        dispensedAt: {
          gte: new Date(new Date().setHours(0, 0, 0, 0)),
        },
      },
    }),
  ]);

  return {
    pending,
    processing,
    partiallyDispensed,
    dispensedToday,
    totalActive: pending + processing + partiallyDispensed,
  };
}

// ─── 1. Accept Prescription (PENDING -> PROCESSING) ──────────────────────────

export async function acceptPrescription(
  hospitalId: string,
  prescriptionId: string,
  pharmacistStaffId: string,
  input: z.infer<typeof AcceptPrescriptionSchema> = {}
) {
  const existing = await getPrescriptionById(hospitalId, prescriptionId);

  if (
    existing.status !== PrescriptionStatus.PENDING &&
    existing.status !== PrescriptionStatus.ACTIVE
  ) {
    throw new AppError(
      `Cannot accept prescription in status '${existing.status}'.`,
      "CONFLICT",
      400
    );
  }

  const validated = AcceptPrescriptionSchema.parse(input);

  return prisma.prescription.update({
    where: { id: prescriptionId },
    data: {
      status: PrescriptionStatus.PROCESSING,
      acceptedAt: new Date(),
      pharmacistId: pharmacistStaffId,
      ...(validated.pharmacistNotes ? { pharmacistNotes: validated.pharmacistNotes } : {}),
    },
    include: PRESCRIPTION_INCLUDE,
  });
}

// ─── 2. Dispense Prescription & Complete (PROCESSING -> DISPENSED) ────────────

export async function dispensePrescription(
  hospitalId: string,
  prescriptionId: string,
  pharmacistStaffId: string,
  input: z.infer<typeof DispensePrescriptionSchema>
) {
  const existing = await getPrescriptionById(hospitalId, prescriptionId);

  if (existing.status === PrescriptionStatus.DISPENSED) {
    throw new AppError("Prescription has already been fully dispensed.", "CONFLICT", 409);
  }
  if (existing.status === PrescriptionStatus.CANCELLED) {
    throw new AppError("Cannot dispense a cancelled prescription order.", "CONFLICT", 400);
  }

  const validated = DispensePrescriptionSchema.parse(input);

  // Update line items and compute final status in transaction
  const updated = await prisma.$transaction(async (tx) => {
    let outOfStockCount = 0;
    let dispensedCount = 0;

    for (const item of validated.items) {
      if (item.itemStatus === "OUT_OF_STOCK") {
        outOfStockCount++;
      } else {
        dispensedCount++;
      }

      await tx.prescriptionItem.update({
        where: { id: item.itemId },
        data: {
          dispensedQuantity: item.dispensedQuantity,
          dispensedDrugName: item.dispensedDrugName || null,
          batchNumber: item.batchNumber || null,
          itemStatus: item.itemStatus,
        },
      });
    }

    // Determine final status
    let finalStatus: PrescriptionStatus = PrescriptionStatus.DISPENSED;
    if (outOfStockCount > 0 && dispensedCount > 0) {
      finalStatus = PrescriptionStatus.PARTIALLY_DISPENSED;
    } else if (outOfStockCount > 0 && dispensedCount === 0) {
      finalStatus = PrescriptionStatus.PROCESSING; // None dispensed yet
    }

    return tx.prescription.update({
      where: { id: prescriptionId },
      data: {
        status: finalStatus,
        dispensedAt: new Date(),
        pharmacistId: pharmacistStaffId,
        pharmacistNotes: validated.pharmacistNotes || existing.pharmacistNotes,
      },
      include: PRESCRIPTION_INCLUDE,
    });
  });

  // Notify ordering physician that prescription is dispensed
  const docUserId = updated.prescribedBy?.userId;
  await createNotification(hospitalId, {
    userId: docUserId || null,
    type: "QUEUE_ALERT",
    title: `Medication Dispensed: ${updated.patient.fullName}`,
    message: `Prescription #${updated.id.slice(-6)} for ${updated.patient.fullName} has been ${updated.status.toLowerCase()} by the hospital pharmacy.`,
    link: `/consultations/${updated.visitId}`,
  });

  return updated;
}

// ─── 3. Cancel Prescription (-> CANCELLED) ───────────────────────────────────

export async function cancelPrescription(
  hospitalId: string,
  prescriptionId: string,
  pharmacistStaffId: string,
  input: z.infer<typeof CancelPrescriptionSchema>
) {
  const existing = await getPrescriptionById(hospitalId, prescriptionId);

  if (existing.status === PrescriptionStatus.DISPENSED) {
    throw new AppError("Cannot cancel an already dispensed prescription order.", "CONFLICT", 400);
  }

  const validated = CancelPrescriptionSchema.parse(input);

  return prisma.prescription.update({
    where: { id: prescriptionId },
    data: {
      status: PrescriptionStatus.CANCELLED,
      pharmacistId: pharmacistStaffId,
      pharmacistNotes: `Cancelled: ${validated.reason}`,
    },
    include: PRESCRIPTION_INCLUDE,
  });
}

// ─── 4. Get Patient Prescription History ──────────────────────────────────────

export async function getPatientPrescriptionHistory(hospitalId: string, patientId: string) {
  return prisma.prescription.findMany({
    where: {
      hospitalId,
      patientId,
    },
    orderBy: { createdAt: "desc" },
    include: {
      prescribedBy: { select: { id: true, fullName: true, professionalRole: true } },
      dispensedBy: { select: { id: true, fullName: true } },
      items: true,
    },
  });
}
