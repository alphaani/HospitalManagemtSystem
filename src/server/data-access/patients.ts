import { prisma } from "@/lib/db";
import { NotFoundError, AppError } from "@/lib/errors";
import { validateTenantOwnership } from "./tenant-validator";
import { z } from "zod";
import { CreatePatientSchema, UpdatePatientSchema } from "@/lib/validations";
import { PaginationParams, PaginatedResult } from "@/types";
import { Prisma } from "@prisma/client";

// ─── Generate Unique Patient ID ───────────────────────────────────────────────

export async function generateNextPatientId(hospitalId: string): Promise<string> {
  // Find all patientIds for this hospital starting with PT-
  const recentPatients = await prisma.patient.findMany({
    where: {
      hospitalId,
      patientId: { startsWith: "PT-" },
    },
    select: { patientId: true },
    orderBy: { createdAt: "desc" },
    take: 100,
  });

  let maxNum = 0;
  for (const p of recentPatients) {
    const match = p.patientId.match(/^PT-(\d+)$/i);
    if (match && match[1]) {
      const num = parseInt(match[1], 10);
      if (!isNaN(num) && num > maxNum) {
        maxNum = num;
      }
    }
  }

  // Fallback to count if no recent PT- matches found
  if (maxNum === 0) {
    const count = await prisma.patient.count({ where: { hospitalId } });
    maxNum = count;
  }

  const nextNum = maxNum + 1;
  return `PT-${String(nextNum).padStart(6, "0")}`;
}

// ─── Duplicate Patient Detection ─────────────────────────────────────────────

export interface DuplicateCheckCriteria {
  phone?: string;
  fullName?: string;
  dateOfBirth?: Date | string;
}

export interface DuplicatePatientMatch {
  id: string;
  patientId: string;
  fullName: string;
  phone: string;
  dateOfBirth: Date;
  gender: string;
  address: string | null;
  registrationDate: Date;
  matchReasons: string[];
  matchScore: number; // 0 to 100
}

export async function checkDuplicatePatients(
  hospitalId: string,
  criteria: DuplicateCheckCriteria
): Promise<DuplicatePatientMatch[]> {
  const { phone, fullName, dateOfBirth } = criteria;
  const cleanPhone = phone?.trim().replace(/[\s\-()]/g, "");
  const cleanName = fullName?.trim().toLowerCase();
  const parsedDob = dateOfBirth ? new Date(dateOfBirth) : null;

  if (!cleanPhone && !cleanName && !parsedDob) {
    return [];
  }

  // Build OR conditions
  const orConditions: Prisma.PatientWhereInput[] = [];

  if (cleanPhone && cleanPhone.length >= 6) {
    orConditions.push({
      phone: { contains: cleanPhone.slice(-8), mode: "insensitive" },
    });
  }

  if (cleanName && cleanName.length >= 3) {
    orConditions.push({
      fullName: { contains: cleanName, mode: "insensitive" },
    });
  }

  if (parsedDob && !isNaN(parsedDob.getTime())) {
    const startOfDay = new Date(parsedDob);
    startOfDay.setHours(0, 0, 0, 0);
    const endOfDay = new Date(parsedDob);
    endOfDay.setHours(23, 59, 59, 999);

    orConditions.push({
      dateOfBirth: {
        gte: startOfDay,
        lte: endOfDay,
      },
    });
  }

  if (orConditions.length === 0) return [];

  const candidates = await prisma.patient.findMany({
    where: {
      hospitalId,
      OR: orConditions,
    },
    take: 10,
    orderBy: { createdAt: "desc" },
  });

  const matches: DuplicatePatientMatch[] = [];

  for (const candidate of candidates) {
    const matchReasons: string[] = [];
    let score = 0;

    // Check Phone Match
    const candPhoneClean = candidate.phone.replace(/[\s\-()]/g, "");
    if (cleanPhone && candPhoneClean) {
      if (cleanPhone === candPhoneClean) {
        matchReasons.push("Exact phone number match");
        score += 50;
      } else if (cleanPhone.slice(-7) === candPhoneClean.slice(-7)) {
        matchReasons.push("Phone number suffix match");
        score += 35;
      }
    }

    // Check Name Match
    const candNameClean = candidate.fullName.trim().toLowerCase();
    if (cleanName && candNameClean) {
      if (cleanName === candNameClean) {
        matchReasons.push("Exact full name match");
        score += 40;
      } else if (candNameClean.includes(cleanName) || cleanName.includes(candNameClean)) {
        matchReasons.push("Similar full name match");
        score += 25;
      }
    }

    // Check Date of Birth Match
    if (parsedDob && !isNaN(parsedDob.getTime())) {
      const candDob = new Date(candidate.dateOfBirth);
      if (
        candDob.getFullYear() === parsedDob.getFullYear() &&
        candDob.getMonth() === parsedDob.getMonth() &&
        candDob.getDate() === parsedDob.getDate()
      ) {
        matchReasons.push("Identical date of birth");
        score += 30;
      } else if (candDob.getFullYear() === parsedDob.getFullYear()) {
        score += 5;
      }
    }

    if (matchReasons.length > 0) {
      matches.push({
        id: candidate.id,
        patientId: candidate.patientId,
        fullName: candidate.fullName,
        phone: candidate.phone,
        dateOfBirth: candidate.dateOfBirth,
        gender: candidate.gender,
        address: candidate.address,
        registrationDate: candidate.registrationDate,
        matchReasons,
        matchScore: Math.min(100, score),
      });
    }
  }

  // Sort by highest match score first
  return matches.sort((a, b) => b.matchScore - a.matchScore);
}

// ─── Query Patients ──────────────────────────────────────────────────────────

export async function getPatientsByHospital(
  hospitalId: string,
  params: PaginationParams & { status?: string; gender?: string } = {}
): Promise<PaginatedResult<unknown>> {
  const { page = 1, limit = 50, search = "", status, gender } = params;
  const skip = (page - 1) * limit;

  const where: Prisma.PatientWhereInput = {
    hospitalId,
    ...(status ? { status: status as Prisma.EnumPatientStatusFilter } : {}),
    ...(gender ? { gender: gender as Prisma.EnumGenderFilter } : {}),
    ...(search
      ? {
          OR: [
            { fullName: { contains: search, mode: "insensitive" } },
            { patientId: { contains: search, mode: "insensitive" } },
            { phone: { contains: search, mode: "insensitive" } },
            { address: { contains: search, mode: "insensitive" } },
          ],
        }
      : {}),
  };

  const [total, data] = await Promise.all([
    prisma.patient.count({ where }),
    prisma.patient.findMany({
      where,
      skip,
      take: limit,
      orderBy: { createdAt: "desc" },
      include: {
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

// ─── Single Patient Profile ──────────────────────────────────────────────────

export async function getPatientById(hospitalId: string, patientId: string) {
  const patient = await prisma.patient.findUnique({
    where: { id: patientId },
    include: {
      visits: {
        orderBy: { visitDate: "desc" },
        include: {
          doctor: {
            select: {
              id: true,
              fullName: true,
              professionalRole: true,
              staffId: true,
            },
          },
          department: {
            select: {
              id: true,
              name: true,
            },
          },
        },
      },
      _count: {
        select: {
          visits: true,
        },
      },
    },
  });

  if (!patient) {
    throw new NotFoundError("Patient");
  }

  validateTenantOwnership(patient, hospitalId, "Patient");
  return patient;
}

// ─── Patient Timeline Architecture ───────────────────────────────────────────

export interface PatientTimelineEvent {
  id: string;
  type: "REGISTRATION" | "VISIT" | "TRIAGE" | "CONSULTATION" | "ADMISSION" | "LAB" | "PRESCRIPTION";
  title: string;
  description: string;
  date: Date;
  status?: string;
  authorName?: string;
  authorRole?: string;
  departmentName?: string;
  metadata?: Record<string, unknown>;
}

export async function getPatientTimeline(
  hospitalId: string,
  patientId: string
): Promise<PatientTimelineEvent[]> {
  const patient = await getPatientById(hospitalId, patientId);

  const events: PatientTimelineEvent[] = [];

  // 1. Registration Event
  events.push({
    id: `reg-${patient.id}`,
    type: "REGISTRATION",
    title: "Patient Registered",
    description: `Registered at hospital with ID ${patient.patientId}`,
    date: patient.registrationDate,
    status: patient.status,
  });

  // 2. Clinical Visits & Encounters
  for (const visit of patient.visits) {
    let type: PatientTimelineEvent["type"] = "VISIT";
    if (visit.status === "TRIAGE") type = "TRIAGE";
    else if (visit.status === "IN_CONSULTATION") type = "CONSULTATION";
    else if (visit.status === "ADMITTED") type = "ADMISSION";

    const descParts: string[] = [];
    if (visit.complaint) descParts.push(`Chief Complaint: ${visit.complaint}`);
    if (visit.diagnosis) descParts.push(`Diagnosis: ${visit.diagnosis}`);
    if (visit.treatment) descParts.push(`Treatment: ${visit.treatment}`);

    events.push({
      id: `visit-${visit.id}`,
      type,
      title: visit.department ? `Visit to ${visit.department.name}` : "Clinical Visit",
      description: descParts.join(" | ") || "Routine clinical encounter registered",
      date: visit.visitDate,
      status: visit.status,
      authorName: visit.doctor?.fullName,
      authorRole: visit.doctor?.professionalRole,
      departmentName: visit.department?.name,
      metadata: {
        symptoms: visit.symptoms,
        notes: visit.notes,
      },
    });
  }

  // Sort chronologically descending (newest first)
  return events.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
}

// ─── Create Patient ──────────────────────────────────────────────────────────

export async function createPatient(
  hospitalId: string,
  input: Omit<z.input<typeof CreatePatientSchema>, "hospitalId"> & { patientId?: string }
) {
  let patientId = input.patientId?.trim();

  // If patientId is empty or not provided, auto-generate next PT-XXXXXX
  if (!patientId) {
    patientId = await generateNextPatientId(hospitalId);
  }

  // Check for duplicate patient ID within this hospital
  const existingPatientId = await prisma.patient.findFirst({
    where: { hospitalId, patientId },
  });

  if (existingPatientId) {
    throw new AppError(
      `Patient ID '${patientId}' already exists in this hospital. Please choose or generate a unique ID.`,
      "DUPLICATE_ENTRY",
      409
    );
  }

  const validated = CreatePatientSchema.parse({
    ...input,
    patientId,
    hospitalId,
  });

  return prisma.patient.create({
    data: {
      ...validated,
      patientId,
    },
  });
}

// ─── Update Patient ──────────────────────────────────────────────────────────

export async function updatePatient(
  hospitalId: string,
  patientId: string,
  input: z.infer<typeof UpdatePatientSchema>
) {
  const existing = await getPatientById(hospitalId, patientId);
  validateTenantOwnership(existing, hospitalId, "Patient");

  const validated = UpdatePatientSchema.parse(input);

  return prisma.patient.update({
    where: { id: patientId },
    data: validated,
  });
}

// ─── Delete / Archive Patient ────────────────────────────────────────────────

export async function deletePatient(hospitalId: string, patientId: string) {
  const existing = await getPatientById(hospitalId, patientId);
  validateTenantOwnership(existing, hospitalId, "Patient");

  if (existing._count.visits > 0) {
    throw new AppError(
      `Cannot delete patient '${existing.fullName}' because they have ${existing._count.visits} historical clinical visit record(s). Archive the record instead.`,
      "BAD_REQUEST",
      400
    );
  }

  return prisma.patient.delete({
    where: { id: patientId },
  });
}
