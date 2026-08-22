import { prisma } from "@/lib/db";
import { AppError, NotFoundError, ForbiddenError } from "@/lib/errors";
import { validateTenantOwnership } from "./tenant-validator";
import { z } from "zod";
import {
  ConsultationDraftSchema,
  ConsultationSignOffSchema,
  CreateLabRequestsSchema,
  CreateRadiologyRequestsSchema,
  CreatePrescriptionSchema,
} from "@/lib/validations";
import { ConsultationStatus, VisitStatus } from "@prisma/client";
import { PaginationParams, PaginatedResult } from "@/types";
import { Prisma } from "@prisma/client";

// ─── Consultation Include Fragment ────────────────────────────────────────────

const CONSULTATION_INCLUDE = {
  patient: {
    select: {
      id: true,
      patientId: true,
      fullName: true,
      gender: true,
      dateOfBirth: true,
      phone: true,
      address: true,
      emergencyContact: true,
      medicalHistory: true,
      registrationDate: true,
    },
  },
  doctor: {
    select: {
      id: true,
      staffId: true,
      fullName: true,
      professionalRole: true,
      departmentId: true,
    },
  },
  visit: {
    select: {
      id: true,
      queueNumber: true,
      visitDate: true,
      status: true,
      priority: true,
      department: { select: { id: true, name: true } },
    },
  },
  labRequests: {
    orderBy: { createdAt: "asc" as const },
  },
  radiologyRequests: {
    orderBy: { createdAt: "asc" as const },
  },
  prescriptions: {
    include: {
      items: true,
    },
    orderBy: { createdAt: "desc" as const },
  },
} satisfies Prisma.ConsultationInclude;

// ─── Get Consultation by Visit ────────────────────────────────────────────────

export async function getConsultationByVisit(hospitalId: string, visitId: string) {
  const consultation = await prisma.consultation.findUnique({
    where: { visitId },
    include: CONSULTATION_INCLUDE,
  });

  if (!consultation) return null;
  validateTenantOwnership(consultation, hospitalId, "Consultation");
  return consultation;
}

// ─── Get Consultation by ID ───────────────────────────────────────────────────

export async function getConsultationById(hospitalId: string, consultationId: string) {
  const consultation = await prisma.consultation.findUnique({
    where: { id: consultationId },
    include: CONSULTATION_INCLUDE,
  });

  if (!consultation) throw new NotFoundError("Consultation");
  validateTenantOwnership(consultation, hospitalId, "Consultation");
  return consultation;
}

// ─── Get Doctor's Consultation Workload ──────────────────────────────────────

export async function getConsultationsByDoctor(
  hospitalId: string,
  doctorId: string,
  params: PaginationParams & { status?: string } = {}
): Promise<PaginatedResult<unknown>> {
  const { page = 1, limit = 20, search = "", status } = params;
  const skip = (page - 1) * limit;

  const where: Prisma.ConsultationWhereInput = {
    hospitalId,
    doctorId,
    ...(status ? { status: status as ConsultationStatus } : {}),
    ...(search
      ? {
          OR: [
            { patient: { fullName: { contains: search, mode: "insensitive" } } },
            { patient: { patientId: { contains: search, mode: "insensitive" } } },
            { diagnosis: { contains: search, mode: "insensitive" } },
          ],
        }
      : {}),
  };

  const [total, data] = await Promise.all([
    prisma.consultation.count({ where }),
    prisma.consultation.findMany({
      where,
      skip,
      take: limit,
      orderBy: { createdAt: "desc" },
      include: {
        patient: { select: { id: true, patientId: true, fullName: true, gender: true, dateOfBirth: true, phone: true } },
        visit: { select: { id: true, queueNumber: true, visitDate: true, status: true, priority: true, department: { select: { id: true, name: true } } } },
        _count: { select: { labRequests: true, radiologyRequests: true, prescriptions: true } },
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

// ─── Get Consultations for a Patient (medical history) ───────────────────────

export async function getConsultationsByPatient(
  hospitalId: string,
  patientId: string,
  limit = 10
) {
  return prisma.consultation.findMany({
    where: {
      hospitalId,
      patientId,
      status: ConsultationStatus.SIGNED_OFF, // Only show signed-off records in history
    },
    orderBy: { createdAt: "desc" },
    take: limit,
    include: {
      doctor: { select: { id: true, fullName: true, professionalRole: true } },
      visit: { select: { id: true, queueNumber: true, visitDate: true, department: { select: { id: true, name: true } } } },
      labRequests: true,
      radiologyRequests: true,
      prescriptions: { include: { items: true } },
    },
  });
}

// ─── Create Consultation (Draft) ─────────────────────────────────────────────

export async function createConsultation(
  hospitalId: string,
  visitId: string,
  doctorId: string
) {
  // Verify visit belongs to this hospital and is active
  const visit = await prisma.visit.findUnique({
    where: { id: visitId },
    select: { id: true, hospitalId: true, patientId: true, status: true },
  });

  if (!visit) throw new NotFoundError("Visit");
  validateTenantOwnership(visit, hospitalId, "Visit");

  if (visit.status !== VisitStatus.IN_PROGRESS) {
    throw new AppError(
      "Consultation can only be started for visits with IN_PROGRESS status. Start the visit first.",
      "BAD_REQUEST",
      400
    );
  }

  // Check if consultation already exists for this visit
  const existing = await prisma.consultation.findUnique({ where: { visitId } });
  if (existing) {
    // Return existing draft rather than throwing
    return prisma.consultation.findUnique({
      where: { visitId },
      include: CONSULTATION_INCLUDE,
    });
  }

  // Verify the doctor belongs to this hospital
  const doctor = await prisma.staff.findUnique({
    where: { id: doctorId },
    select: { id: true, hospitalId: true, professionalRole: true },
  });
  if (!doctor || doctor.hospitalId !== hospitalId) {
    throw new ForbiddenError("Doctor not found or does not belong to this hospital");
  }

  return prisma.consultation.create({
    data: {
      hospitalId,
      visitId,
      patientId: visit.patientId,
      doctorId,
      status: ConsultationStatus.DRAFT,
    },
    include: CONSULTATION_INCLUDE,
  });
}

// ─── Save Draft (Autosave — no audit log) ────────────────────────────────────

export async function saveDraft(
  hospitalId: string,
  consultationId: string,
  doctorId: string,
  input: z.infer<typeof ConsultationDraftSchema>
) {
  const existing = await prisma.consultation.findUnique({
    where: { id: consultationId },
    select: { id: true, hospitalId: true, doctorId: true, status: true },
  });

  if (!existing) throw new NotFoundError("Consultation");
  validateTenantOwnership(existing, hospitalId, "Consultation");

  if (existing.status === ConsultationStatus.SIGNED_OFF) {
    throw new AppError(
      "This consultation has been signed off and is now read-only. It cannot be modified.",
      "CONFLICT",
      409
    );
  }

  // Only the assigned doctor or an admin can save drafts
  if (existing.doctorId !== doctorId) {
    throw new ForbiddenError("Only the assigned physician can edit this consultation");
  }

  const validated = ConsultationDraftSchema.parse(input);

  return prisma.consultation.update({
    where: { id: consultationId },
    data: { ...validated },
    include: CONSULTATION_INCLUDE,
  });
}

// ─── Sign Off Consultation (Permanent, Audited) ───────────────────────────────

export async function signOffConsultation(
  hospitalId: string,
  consultationId: string,
  doctorId: string,
  input: z.infer<typeof ConsultationSignOffSchema>
) {
  const existing = await prisma.consultation.findUnique({
    where: { id: consultationId },
    select: { id: true, hospitalId: true, doctorId: true, status: true, visitId: true },
  });

  if (!existing) throw new NotFoundError("Consultation");
  validateTenantOwnership(existing, hospitalId, "Consultation");

  if (existing.status === ConsultationStatus.SIGNED_OFF) {
    throw new AppError(
      "This consultation has already been signed off.",
      "CONFLICT",
      409
    );
  }

  if (existing.doctorId !== doctorId) {
    throw new ForbiddenError("Only the assigned physician can sign off this consultation");
  }

  const validated = ConsultationSignOffSchema.parse(input);

  // Use a transaction to atomically sign off consultation and mark visit COMPLETED
  const [consultation] = await prisma.$transaction([
    prisma.consultation.update({
      where: { id: consultationId },
      data: {
        ...validated,
        status: ConsultationStatus.SIGNED_OFF,
        signedAt: new Date(),
      },
      include: CONSULTATION_INCLUDE,
    }),
    prisma.visit.update({
      where: { id: existing.visitId },
      data: {
        status: VisitStatus.COMPLETED,
        completedAt: new Date(),
        diagnosis: validated.diagnosis,
        treatment: validated.treatmentPlan || null,
        notes: validated.notes || null,
      },
    }),
  ]);

  return consultation;
}

// ─── Request Lab Tests ────────────────────────────────────────────────────────

export async function requestLabTests(
  hospitalId: string,
  consultationId: string,
  doctorStaffId: string,
  input: z.infer<typeof CreateLabRequestsSchema>
) {
  const consultation = await prisma.consultation.findUnique({
    where: { id: consultationId },
    select: { id: true, hospitalId: true, visitId: true, patientId: true, status: true },
  });

  if (!consultation) throw new NotFoundError("Consultation");
  validateTenantOwnership(consultation, hospitalId, "Consultation");

  if (consultation.status === ConsultationStatus.SIGNED_OFF) {
    throw new AppError("Cannot add lab requests to a signed-off consultation", "CONFLICT", 409);
  }

  const validated = CreateLabRequestsSchema.parse(input);

  return prisma.labRequest.createMany({
    data: validated.items.map((item) => ({
      hospitalId,
      consultationId,
      visitId: consultation.visitId,
      patientId: consultation.patientId,
      requestedById: doctorStaffId,
      testName: item.testName,
      testCode: item.testCode || null,
      priority: item.priority,
      clinicalNotes: item.clinicalNotes || null,
      status: "PENDING",
    })),
  });
}

// ─── Request Radiology Studies ────────────────────────────────────────────────

export async function requestRadiology(
  hospitalId: string,
  consultationId: string,
  doctorStaffId: string,
  input: z.infer<typeof CreateRadiologyRequestsSchema>
) {
  const consultation = await prisma.consultation.findUnique({
    where: { id: consultationId },
    select: { id: true, hospitalId: true, visitId: true, patientId: true, status: true },
  });

  if (!consultation) throw new NotFoundError("Consultation");
  validateTenantOwnership(consultation, hospitalId, "Consultation");

  if (consultation.status === ConsultationStatus.SIGNED_OFF) {
    throw new AppError("Cannot add radiology requests to a signed-off consultation", "CONFLICT", 409);
  }

  const validated = CreateRadiologyRequestsSchema.parse(input);

  return prisma.radiologyRequest.createMany({
    data: validated.items.map((item) => ({
      hospitalId,
      consultationId,
      visitId: consultation.visitId,
      patientId: consultation.patientId,
      requestedById: doctorStaffId,
      studyType: item.studyType,
      bodyPart: item.bodyPart,
      clinicalInfo: item.clinicalInfo || null,
      priority: item.priority,
      status: "PENDING",
    })),
  });
}

// ─── Create / Replace Prescription ───────────────────────────────────────────

export async function createPrescription(
  hospitalId: string,
  consultationId: string,
  doctorStaffId: string,
  input: z.infer<typeof CreatePrescriptionSchema>
) {
  const consultation = await prisma.consultation.findUnique({
    where: { id: consultationId },
    select: { id: true, hospitalId: true, visitId: true, patientId: true, status: true },
  });

  if (!consultation) throw new NotFoundError("Consultation");
  validateTenantOwnership(consultation, hospitalId, "Consultation");

  if (consultation.status === ConsultationStatus.SIGNED_OFF) {
    throw new AppError("Cannot modify prescriptions on a signed-off consultation", "CONFLICT", 409);
  }

  const validated = CreatePrescriptionSchema.parse(input);

  // Create prescription with nested items in a transaction
  const prescription = await prisma.$transaction(async (tx) => {
    return tx.prescription.create({
      data: {
        hospitalId,
        consultationId,
        visitId: consultation.visitId,
        patientId: consultation.patientId,
        prescribedById: doctorStaffId,
        notes: validated.notes || null,
        status: "PENDING",
        items: {
          create: validated.items.map((item) => ({
            drugName: item.drugName,
            dosage: item.dosage,
            route: item.route,
            frequency: item.frequency,
            duration: item.duration,
            quantity: item.quantity || null,
            instructions: item.instructions || null,
            itemStatus: "PENDING",
          })),
        },
      },
      include: { items: true, patient: { select: { fullName: true, patientId: true } } },
    });
  });

  // Notify Pharmacy Department queue of new prescription arrival
  const pharmacyDept = await prisma.department.findFirst({
    where: { hospitalId, name: { contains: "Pharmacy", mode: "insensitive" } },
    select: { id: true },
  });

  await prisma.notification.create({
    data: {
      hospitalId,
      departmentId: pharmacyDept?.id || null,
      type: "QUEUE_ALERT",
      title: `New Prescription Arrived: ${prescription.patient.fullName}`,
      message: `${prescription.items.length} medication(s) prescribed for ${prescription.patient.fullName} (${prescription.patient.patientId}). Ready for pharmacy dispensing.`,
      link: `/pharmacy`,
    },
  });

  return prescription;
}

// ─── Get Lab Requests (for Phase 7 Lab Module) ───────────────────────────────

export async function getLabRequests(
  hospitalId: string,
  params: PaginationParams & { status?: string; patientId?: string } = {}
) {
  const { page = 1, limit = 50, status, patientId } = params;
  const skip = (page - 1) * limit;

  const where: Prisma.LabRequestWhereInput = {
    hospitalId,
    ...(status ? { status: status as Prisma.EnumLabRequestStatusFilter } : { status: "PENDING" }),
    ...(patientId ? { patientId } : {}),
  };

  const [total, data] = await Promise.all([
    prisma.labRequest.count({ where }),
    prisma.labRequest.findMany({
      where,
      skip,
      take: limit,
      orderBy: [{ priority: "desc" }, { createdAt: "asc" }],
      include: {
        patient: { select: { id: true, patientId: true, fullName: true } },
        requestedBy: { select: { id: true, fullName: true, professionalRole: true } },
        consultation: { select: { id: true, visitId: true } },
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

// ─── Get Radiology Requests (for Phase 7) ────────────────────────────────────

export async function getRadiologyRequests(
  hospitalId: string,
  params: PaginationParams & { status?: string; patientId?: string } = {}
) {
  const { page = 1, limit = 50, status, patientId } = params;
  const skip = (page - 1) * limit;

  const where: Prisma.RadiologyRequestWhereInput = {
    hospitalId,
    ...(status ? { status: status as Prisma.EnumRadiologyRequestStatusFilter } : { status: "PENDING" }),
    ...(patientId ? { patientId } : {}),
  };

  const [total, data] = await Promise.all([
    prisma.radiologyRequest.count({ where }),
    prisma.radiologyRequest.findMany({
      where,
      skip,
      take: limit,
      orderBy: [{ priority: "desc" }, { createdAt: "asc" }],
      include: {
        patient: { select: { id: true, patientId: true, fullName: true } },
        requestedBy: { select: { id: true, fullName: true, professionalRole: true } },
        consultation: { select: { id: true, visitId: true } },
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
