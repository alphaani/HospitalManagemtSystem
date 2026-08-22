import { prisma } from "@/lib/db";
import { NotFoundError, AppError } from "@/lib/errors";
import { validateTenantOwnership } from "./tenant-validator";
import { z } from "zod";
import {
  CreateVisitSchema,
  UpdateVisitSchema,
  CompleteVisitSchema,
  ReferVisitSchema,
} from "@/lib/validations";
import { PaginationParams, PaginatedResult } from "@/types";
import { Prisma, VisitStatus } from "@prisma/client";
import { createNotification } from "./notifications";

// ─── Generate Daily Queue Number ──────────────────────────────────────────────

export async function generateNextQueueNumber(
  hospitalId: string,
  departmentId?: string | null
): Promise<string> {
  const startOfDay = new Date();
  startOfDay.setHours(0, 0, 0, 0);

  const endOfDay = new Date();
  endOfDay.setHours(23, 59, 59, 999);

  // Count visits created today for this department in this hospital
  const countToday = await prisma.visit.count({
    where: {
      hospitalId,
      ...(departmentId ? { departmentId } : {}),
      visitDate: {
        gte: startOfDay,
        lte: endOfDay,
      },
    },
  });

  const nextNum = countToday + 1;
  return `Q-${String(nextNum).padStart(3, "0")}`;
}

// ─── Get Department Queue ─────────────────────────────────────────────────────

export interface DepartmentQueueItem {
  id: string;
  queueNumber: string;
  visitDate: Date;
  status: VisitStatus;
  priority: string;
  complaint: string | null;
  symptoms: string | null;
  diagnosis: string | null;
  treatment: string | null;
  prescription: string | null;
  notes: string | null;
  startedAt: Date | null;
  completedAt: Date | null;
  patient: {
    id: string;
    patientId: string;
    fullName: string;
    gender: string;
    dateOfBirth: Date;
    phone: string;
    medicalHistory: string | null;
  };
  doctor: {
    id: string;
    staffId: string;
    fullName: string;
    professionalRole: string;
  } | null;
  department: {
    id: string;
    name: string;
  } | null;
}

export async function getDepartmentQueue(
  hospitalId: string,
  departmentId?: string | null,
  statusFilter?: string
): Promise<DepartmentQueueItem[]> {
  const where: Prisma.VisitWhereInput = {
    hospitalId,
    ...(departmentId && departmentId !== "all" ? { departmentId } : {}),
    ...(statusFilter && statusFilter !== "all"
      ? { status: statusFilter as VisitStatus }
      : {
          status: {
            in: [VisitStatus.WAITING, VisitStatus.IN_PROGRESS, VisitStatus.REFERRED],
          },
        }),
  };

  const visits = await prisma.visit.findMany({
    where,
    orderBy: [
      { priority: "desc" }, // EMERGENCY > URGENT > NORMAL
      { visitDate: "asc" },
    ],
    include: {
      patient: {
        select: {
          id: true,
          patientId: true,
          fullName: true,
          gender: true,
          dateOfBirth: true,
          phone: true,
          medicalHistory: true,
        },
      },
      doctor: {
        select: {
          id: true,
          staffId: true,
          fullName: true,
          professionalRole: true,
        },
      },
      department: {
        select: {
          id: true,
          name: true,
        },
      },
    },
  });

  return visits.map((v) => ({
    id: v.id,
    queueNumber: v.queueNumber || "Q-000",
    visitDate: v.visitDate,
    status: v.status,
    priority: v.priority,
    complaint: v.complaint,
    symptoms: v.symptoms,
    diagnosis: v.diagnosis,
    treatment: v.treatment,
    prescription: v.prescription,
    notes: v.notes,
    startedAt: v.startedAt,
    completedAt: v.completedAt,
    patient: v.patient,
    doctor: v.doctor,
    department: v.department,
  }));
}

// ─── Query Visits with Pagination & Search ────────────────────────────────────

export async function getVisitsByHospital(
  hospitalId: string,
  params: PaginationParams & { status?: string; departmentId?: string; doctorId?: string } = {}
): Promise<PaginatedResult<unknown>> {
  const { page = 1, limit = 50, search = "", status, departmentId, doctorId } = params;
  const skip = (page - 1) * limit;

  const where: Prisma.VisitWhereInput = {
    hospitalId,
    ...(status ? { status: status as Prisma.EnumVisitStatusFilter } : {}),
    ...(departmentId ? { departmentId } : {}),
    ...(doctorId ? { doctorId } : {}),
    ...(search
      ? {
          OR: [
            { patient: { fullName: { contains: search, mode: "insensitive" } } },
            { patient: { patientId: { contains: search, mode: "insensitive" } } },
            { queueNumber: { contains: search, mode: "insensitive" } },
            { diagnosis: { contains: search, mode: "insensitive" } },
            { complaint: { contains: search, mode: "insensitive" } },
          ],
        }
      : {}),
  };

  const [total, data] = await Promise.all([
    prisma.visit.count({ where }),
    prisma.visit.findMany({
      where,
      skip,
      take: limit,
      orderBy: { visitDate: "desc" },
      include: {
        patient: {
          select: {
            id: true,
            patientId: true,
            fullName: true,
            gender: true,
            dateOfBirth: true,
            phone: true,
          },
        },
        department: {
          select: {
            id: true,
            name: true,
          },
        },
        doctor: {
          select: {
            id: true,
            fullName: true,
            professionalRole: true,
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

// ─── Get Single Visit ─────────────────────────────────────────────────────────

export async function getVisitById(hospitalId: string, visitId: string) {
  const visit = await prisma.visit.findUnique({
    where: { id: visitId },
    include: {
      patient: true,
      department: true,
      doctor: true,
    },
  });

  if (!visit) {
    throw new NotFoundError("Visit record");
  }

  validateTenantOwnership(visit, hospitalId, "Visit record");
  return visit;
}

// ─── Create Visit (Reception / OPD Workflow) ──────────────────────────────────

export async function createVisit(
  hospitalId: string,
  input: Omit<z.input<typeof CreateVisitSchema>, "hospitalId"> & { queueNumber?: string }
) {
  let queueNumber = input.queueNumber?.trim();
  if (!queueNumber) {
    queueNumber = await generateNextQueueNumber(hospitalId, input.departmentId);
  }

  const validated = CreateVisitSchema.parse({
    ...input,
    queueNumber,
    hospitalId,
  });

  const visit = await prisma.visit.create({
    data: {
      ...validated,
      queueNumber,
    },
    include: {
      patient: true,
      department: true,
      doctor: true,
    },
  });

  // Notify department or assigned doctor of incoming patient in queue
  if (visit.departmentId) {
    await createNotification(hospitalId, {
      departmentId: visit.departmentId,
      userId: visit.doctor?.userId || null,
      type: "QUEUE_ALERT",
      title: `New Patient in Queue: ${visit.patient.fullName}`,
      message: `Queue ticket ${visit.queueNumber} (${visit.patient.patientId}) was registered for ${visit.department?.name || "Department"}.`,
      link: `/visits?departmentId=${visit.departmentId}`,
    });
  }

  return visit;
}

// ─── Start Visit Action (Staff Accepts Patient) ───────────────────────────────

export async function startVisit(
  hospitalId: string,
  visitId: string,
  doctorId?: string | null
) {
  const existing = await getVisitById(hospitalId, visitId);
  validateTenantOwnership(existing, hospitalId, "Visit record");

  if (existing.status !== VisitStatus.WAITING && existing.status !== VisitStatus.REFERRED) {
    throw new AppError(
      `Cannot start visit because current status is '${existing.status}'. Only WAITING or REFERRED visits can be started.`,
      "BAD_REQUEST",
      400
    );
  }

  const updated = await prisma.visit.update({
    where: { id: visitId },
    data: {
      status: VisitStatus.IN_PROGRESS,
      startedAt: new Date(),
      ...(doctorId ? { doctorId } : {}),
    },
    include: {
      patient: true,
      department: true,
      doctor: true,
    },
  });

  return updated;
}

// ─── Complete Visit Action (Staff Discharges / Signs off) ─────────────────────

export async function completeVisit(
  hospitalId: string,
  visitId: string,
  input: z.infer<typeof CompleteVisitSchema>
) {
  const existing = await getVisitById(hospitalId, visitId);
  validateTenantOwnership(existing, hospitalId, "Visit record");

  const validated = CompleteVisitSchema.parse(input);

  const updated = await prisma.visit.update({
    where: { id: visitId },
    data: {
      status: VisitStatus.COMPLETED,
      completedAt: new Date(),
      diagnosis: validated.diagnosis,
      treatment: validated.treatment || null,
      prescription: validated.prescription || null,
      notes: validated.notes || null,
    },
    include: {
      patient: true,
      department: true,
      doctor: true,
    },
  });

  return updated;
}

// ─── Refer Visit Action (Transfer Patient to Another Department) ──────────────

export async function referVisit(
  hospitalId: string,
  visitId: string,
  input: z.infer<typeof ReferVisitSchema>
) {
  const existing = await getVisitById(hospitalId, visitId);
  validateTenantOwnership(existing, hospitalId, "Visit record");

  const validated = ReferVisitSchema.parse(input);

  // 1. Mark original visit as REFERRED
  const updatedOriginal = await prisma.visit.update({
    where: { id: visitId },
    data: {
      status: VisitStatus.REFERRED,
      referredDepartmentId: validated.referredDepartmentId,
      referralNotes: validated.referralNotes,
      completedAt: new Date(),
    },
    include: {
      patient: true,
      department: true,
      doctor: true,
    },
  });

  // 2. Automatically spawn a new linked encounter in the target department's queue
  const newQueueNumber = await generateNextQueueNumber(
    hospitalId,
    validated.referredDepartmentId
  );

  const targetDeptVisit = await prisma.visit.create({
    data: {
      hospitalId,
      patientId: existing.patientId,
      departmentId: validated.referredDepartmentId,
      doctorId: validated.doctorId || null,
      queueNumber: newQueueNumber,
      status: VisitStatus.WAITING,
      priority: existing.priority,
      complaint: `Referred from ${existing.department?.name || "Department"}: ${validated.referralNotes}`,
      symptoms: existing.symptoms,
      notes: `Referral source: Visit ID ${existing.id}`,
    },
    include: {
      department: true,
      patient: true,
    },
  });

  // 3. Notify the target department of the incoming referral
  await createNotification(hospitalId, {
    departmentId: validated.referredDepartmentId,
    type: "VISIT_REFERRED",
    title: `Referral Incoming: ${existing.patient.fullName}`,
    message: `Patient was referred from ${existing.department?.name || "Clinic"} with ticket ${targetDeptVisit.queueNumber}. Reason: ${validated.referralNotes}`,
    link: `/visits?departmentId=${validated.referredDepartmentId}`,
  });

  return {
    originalVisit: updatedOriginal,
    referredVisit: targetDeptVisit,
  };
}

// ─── Cancel Visit Action ──────────────────────────────────────────────────────

export async function cancelVisit(
  hospitalId: string,
  visitId: string,
  notes?: string | null
) {
  const existing = await getVisitById(hospitalId, visitId);
  validateTenantOwnership(existing, hospitalId, "Visit record");

  return prisma.visit.update({
    where: { id: visitId },
    data: {
      status: VisitStatus.CANCELLED,
      completedAt: new Date(),
      ...(notes ? { notes: `Cancelled: ${notes}` } : {}),
    },
    include: {
      patient: true,
      department: true,
      doctor: true,
    },
  });
}

// ─── Update Visit General ────────────────────────────────────────────────────

export async function updateVisit(
  hospitalId: string,
  visitId: string,
  input: z.infer<typeof UpdateVisitSchema>
) {
  const existing = await getVisitById(hospitalId, visitId);
  validateTenantOwnership(existing, hospitalId, "Visit record");

  const validated = UpdateVisitSchema.parse(input);

  return prisma.visit.update({
    where: { id: visitId },
    data: validated,
    include: {
      patient: true,
      department: true,
      doctor: true,
    },
  });
}
