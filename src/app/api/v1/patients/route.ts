import { NextRequest } from "next/server";
import { requirePermission } from "@/server/auth/guards";
import { getPatientsByHospital, createPatient } from "@/server/data-access/patients";
import { logAuditEvent } from "@/server/data-access/audit-logs";
import { successResponse, paginatedResponse, errorResponse } from "@/lib/api-response";
import { boundedPagination, sanitizeSearchQuery } from "@/lib/security";

export async function GET(req: NextRequest) {
  try {
    // 1. Require authentication & permission; extract hospitalId securely from verified token
    const session = await requirePermission("patients.view");
    const hospitalId = session.hospitalId;

    const { searchParams } = new URL(req.url);
    const { page, limit } = boundedPagination(
      searchParams.get("page") || "1",
      searchParams.get("limit") || "20"
    );
    const search = sanitizeSearchQuery(searchParams.get("search"));
    const status = searchParams.get("status") || undefined;
    const gender = searchParams.get("gender") || undefined;

    const result = await getPatientsByHospital(hospitalId, {
      page,
      limit,
      search,
      status,
      gender,
    });

    // 2. Log audit event for viewing patient records
    await logAuditEvent(hospitalId, {
      userId: session.sub,
      action: "PATIENT_VIEWED",
      entity: "Patient",
      description: `User ${session.name} viewed patient directory (page ${page})`,
      ipAddress: req.headers.get("x-forwarded-for") || req.headers.get("x-real-ip"),
      userAgent: req.headers.get("user-agent"),
    });

    return paginatedResponse(
      result.data,
      result.pagination.total,
      result.pagination.page,
      result.pagination.limit
    );
  } catch (error) {
    return errorResponse(error);
  }
}

export async function POST(req: NextRequest) {
  try {
    // 1. Require 'patients.create' permission
    const session = await requirePermission("patients.create");
    const hospitalId = session.hospitalId;

    const body = await req.json();
    // Enforce hospitalId from session ONLY
    const patient = await createPatient(hospitalId, {
      ...body,
      hospitalId,
    });

    // 2. Audit log creation
    await logAuditEvent(hospitalId, {
      userId: session.sub,
      action: "PATIENT_CREATED",
      entity: "Patient",
      entityId: patient.id,
      description: `Registered new patient: ${patient.fullName} (${patient.patientId})`,
      ipAddress: req.headers.get("x-forwarded-for") || req.headers.get("x-real-ip"),
      userAgent: req.headers.get("user-agent"),
    });

    return successResponse(patient, "Patient created successfully", undefined, 201);
  } catch (error) {
    return errorResponse(error);
  }
}
