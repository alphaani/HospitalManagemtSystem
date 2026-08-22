import { prisma } from "@/lib/db";
import { AppError, NotFoundError } from "@/lib/errors";
import { validateTenantOwnership } from "./tenant-validator";
import { z } from "zod";
import {
  AcceptLabRequestSchema,
  CollectLabSampleSchema,
  ProcessLabTestSchema,
  CompleteLabTestSchema,
  CancelLabRequestSchema,
} from "@/lib/validations";
import { LabRequestStatus, Prisma } from "@prisma/client";
import { PaginationParams, PaginatedResult } from "@/types";
import { createNotification } from "./notifications";

// Authorized Patient fields visible to laboratory staff (no financial or unrelated records)
const LAB_PATIENT_SELECT = {
  id: true,
  patientId: true,
  fullName: true,
  gender: true,
  dateOfBirth: true,
  phone: true,
};

const LAB_REQUEST_INCLUDE = {
  patient: { select: LAB_PATIENT_SELECT },
  requestedBy: {
    select: {
      id: true,
      staffId: true,
      fullName: true,
      professionalRole: true,
      department: { select: { id: true, name: true } },
      userId: true,
    },
  },
  technician: {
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
      status: true,
    },
  },
} satisfies Prisma.LabRequestInclude;

// ─── Query Lab Requests (Workstation Queue) ───────────────────────────────────

export async function getLabRequestsQueue(
  hospitalId: string,
  params: PaginationParams & { status?: string; priority?: string; patientId?: string } = {}
): Promise<PaginatedResult<unknown>> {
  const { page = 1, limit = 50, search = "", status, priority, patientId } = params;
  const skip = (page - 1) * limit;

  let statusFilter: Prisma.EnumLabRequestStatusFilter | undefined;
  if (status && status !== "ALL") {
    if (status === "PENDING_OR_REQUESTED") {
      statusFilter = { in: [LabRequestStatus.REQUESTED, LabRequestStatus.PENDING] };
    } else {
      statusFilter = { equals: status as LabRequestStatus };
    }
  }

  const where: Prisma.LabRequestWhereInput = {
    hospitalId,
    ...(statusFilter ? { status: statusFilter } : {}),
    ...(priority && priority !== "ALL" ? { priority: priority as Prisma.EnumOrderPriorityFilter } : {}),
    ...(patientId ? { patientId } : {}),
    ...(search
      ? {
          OR: [
            { testName: { contains: search, mode: "insensitive" } },
            { testCode: { contains: search, mode: "insensitive" } },
            { patient: { fullName: { contains: search, mode: "insensitive" } } },
            { patient: { patientId: { contains: search, mode: "insensitive" } } },
            { result: { contains: search, mode: "insensitive" } },
          ],
        }
      : {}),
  };

  const [total, data] = await Promise.all([
    prisma.labRequest.count({ where }),
    prisma.labRequest.findMany({
      where,
      skip,
      take: limit,
      orderBy: [
        { priority: "desc" }, // STAT > URGENT > ROUTINE
        { createdAt: "asc" },
      ],
      include: LAB_REQUEST_INCLUDE,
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

// ─── Get Single Lab Request by ID ─────────────────────────────────────────────

export async function getLabRequestById(hospitalId: string, requestId: string) {
  const labRequest = await prisma.labRequest.findUnique({
    where: { id: requestId },
    include: LAB_REQUEST_INCLUDE,
  });

  if (!labRequest) throw new NotFoundError("Laboratory request");
  validateTenantOwnership(labRequest, hospitalId, "Laboratory request");
  return labRequest;
}

// ─── Laboratory Workstation KPI Counters ──────────────────────────────────────

export async function getLabDashboardStats(hospitalId: string) {
  const [requested, accepted, sampleCollected, processing, completedToday, criticalCount] =
    await Promise.all([
      prisma.labRequest.count({
        where: { hospitalId, status: { in: [LabRequestStatus.REQUESTED, LabRequestStatus.PENDING] } },
      }),
      prisma.labRequest.count({
        where: { hospitalId, status: LabRequestStatus.ACCEPTED },
      }),
      prisma.labRequest.count({
        where: {
          hospitalId,
          status: { in: [LabRequestStatus.SAMPLE_COLLECTED, LabRequestStatus.COLLECTED] },
        },
      }),
      prisma.labRequest.count({
        where: {
          hospitalId,
          status: { in: [LabRequestStatus.PROCESSING, LabRequestStatus.IN_PROGRESS] },
        },
      }),
      prisma.labRequest.count({
        where: {
          hospitalId,
          status: LabRequestStatus.COMPLETED,
          completedAt: {
            gte: new Date(new Date().setHours(0, 0, 0, 0)),
          },
        },
      }),
      prisma.labRequest.count({
        where: { hospitalId, resultFlag: "CRITICAL", status: LabRequestStatus.COMPLETED },
      }),
    ]);

  return {
    requested,
    accepted,
    sampleCollected,
    processing,
    completedToday,
    criticalCount,
    totalActive: requested + accepted + sampleCollected + processing,
  };
}

// ─── 1. Accept Lab Request (REQUESTED -> ACCEPTED) ───────────────────────────

export async function acceptLabRequest(
  hospitalId: string,
  requestId: string,
  technicianStaffId: string,
  input: z.infer<typeof AcceptLabRequestSchema> = {}
) {
  const existing = await getLabRequestById(hospitalId, requestId);

  if (existing.status !== LabRequestStatus.REQUESTED && existing.status !== LabRequestStatus.PENDING) {
    throw new AppError(
      `Cannot accept lab request in status '${existing.status}'. It must be in REQUESTED or PENDING status.`,
      "CONFLICT",
      400
    );
  }

  const validated = AcceptLabRequestSchema.parse(input);

  return prisma.labRequest.update({
    where: { id: requestId },
    data: {
      status: LabRequestStatus.ACCEPTED,
      acceptedAt: new Date(),
      technicianId: technicianStaffId,
      ...(validated.technicianNotes ? { technicianNotes: validated.technicianNotes } : {}),
    },
    include: LAB_REQUEST_INCLUDE,
  });
}

// ─── 2. Collect Sample (ACCEPTED -> SAMPLE_COLLECTED) ─────────────────────────

export async function collectLabSample(
  hospitalId: string,
  requestId: string,
  technicianStaffId: string,
  input: z.infer<typeof CollectLabSampleSchema>
) {
  const existing = await getLabRequestById(hospitalId, requestId);

  if (
    existing.status !== LabRequestStatus.ACCEPTED &&
    existing.status !== LabRequestStatus.REQUESTED &&
    existing.status !== LabRequestStatus.PENDING
  ) {
    throw new AppError(
      `Cannot collect specimen in status '${existing.status}'.`,
      "CONFLICT",
      400
    );
  }

  const validated = CollectLabSampleSchema.parse(input);

  return prisma.labRequest.update({
    where: { id: requestId },
    data: {
      status: LabRequestStatus.SAMPLE_COLLECTED,
      sampleType: validated.sampleType,
      sampleCollectedAt: new Date(),
      sampleNotes: validated.sampleNotes || null,
      technicianId: technicianStaffId,
      acceptedAt: existing.acceptedAt || new Date(),
    },
    include: LAB_REQUEST_INCLUDE,
  });
}

// ─── 3. Start Processing (SAMPLE_COLLECTED -> PROCESSING) ─────────────────────

export async function startProcessingLabTest(
  hospitalId: string,
  requestId: string,
  technicianStaffId: string,
  input: z.infer<typeof ProcessLabTestSchema> = {}
) {
  const existing = await getLabRequestById(hospitalId, requestId);

  if (
    existing.status !== LabRequestStatus.SAMPLE_COLLECTED &&
    existing.status !== LabRequestStatus.COLLECTED &&
    existing.status !== LabRequestStatus.ACCEPTED
  ) {
    throw new AppError(
      `Cannot start processing in status '${existing.status}'. Sample must be collected first.`,
      "CONFLICT",
      400
    );
  }

  const validated = ProcessLabTestSchema.parse(input);

  return prisma.labRequest.update({
    where: { id: requestId },
    data: {
      status: LabRequestStatus.PROCESSING,
      processedAt: new Date(),
      technicianId: technicianStaffId,
      ...(validated.technicianNotes ? { technicianNotes: validated.technicianNotes } : {}),
    },
    include: LAB_REQUEST_INCLUDE,
  });
}

// ─── 4. Enter Result & Complete (PROCESSING -> COMPLETED) ────────────────────

export async function completeLabTest(
  hospitalId: string,
  requestId: string,
  technicianStaffId: string,
  input: z.infer<typeof CompleteLabTestSchema>
) {
  const existing = await getLabRequestById(hospitalId, requestId);

  if (existing.status === LabRequestStatus.COMPLETED) {
    throw new AppError("Laboratory test has already been completed.", "CONFLICT", 409);
  }
  if (existing.status === LabRequestStatus.CANCELLED) {
    throw new AppError("Cannot complete a cancelled laboratory order.", "CONFLICT", 400);
  }

  const validated = CompleteLabTestSchema.parse(input);

  const completed = await prisma.labRequest.update({
    where: { id: requestId },
    data: {
      status: LabRequestStatus.COMPLETED,
      completedAt: new Date(),
      result: validated.result,
      resultFlag: validated.resultFlag,
      technicianNotes: validated.technicianNotes || existing.technicianNotes,
      technicianId: technicianStaffId,
    },
    include: LAB_REQUEST_INCLUDE,
  });

  // Notify ordering doctor & clinical department of completed laboratory result
  const docUserId = completed.requestedBy?.userId;
  await createNotification(hospitalId, {
    userId: docUserId || null,
    type: "QUEUE_ALERT",
    title: `Lab Result Ready: ${completed.testName} (${completed.patient.fullName})`,
    message: `${completed.testName} for ${completed.patient.fullName} (${completed.patient.patientId}) is now completed. Result Flag: ${completed.resultFlag}.`,
    link: `/consultations/${completed.visitId}`,
  });

  return completed;
}

// ─── 5. Cancel Lab Request (-> CANCELLED) ─────────────────────────────────────

export async function cancelLabRequest(
  hospitalId: string,
  requestId: string,
  _technicianStaffId: string,
  input: z.infer<typeof CancelLabRequestSchema>
) {
  const existing = await getLabRequestById(hospitalId, requestId);

  if (existing.status === LabRequestStatus.COMPLETED) {
    throw new AppError("Cannot cancel a completed laboratory investigation.", "CONFLICT", 400);
  }

  const validated = CancelLabRequestSchema.parse(input);

  return prisma.labRequest.update({
    where: { id: requestId },
    data: {
      status: LabRequestStatus.CANCELLED,
      completedAt: new Date(),
      technicianNotes: `Cancelled: ${validated.reason}`,
    },
    include: LAB_REQUEST_INCLUDE,
  });
}

// ─── Get Completed Lab Results for Patient Profile ────────────────────────────

export async function getPatientCompletedLabResults(hospitalId: string, patientId: string) {
  return prisma.labRequest.findMany({
    where: {
      hospitalId,
      patientId,
      status: LabRequestStatus.COMPLETED,
    },
    orderBy: { completedAt: "desc" },
    include: {
      requestedBy: { select: { id: true, fullName: true, professionalRole: true } },
      technician: { select: { id: true, fullName: true } },
    },
  });
}
