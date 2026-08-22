import { NextRequest } from "next/server";
import { requirePermission } from "@/server/auth/guards";
import { getVisitsByHospital, createVisit } from "@/server/data-access/visits";
import { logAuditEvent } from "@/server/data-access/audit-logs";
import { successResponse, paginatedResponse, errorResponse } from "@/lib/api-response";

export async function GET(req: NextRequest) {
  try {
    const session = await requirePermission("visits.view");
    const hospitalId = session.hospitalId;

    const { searchParams } = new URL(req.url);
    const page = parseInt(searchParams.get("page") || "1", 10);
    const limit = parseInt(searchParams.get("limit") || "50", 10);
    const search = searchParams.get("search") || "";
    const status = searchParams.get("status") || undefined;
    const departmentId = searchParams.get("departmentId") || undefined;
    const doctorId = searchParams.get("doctorId") || undefined;

    const result = await getVisitsByHospital(hospitalId, {
      page,
      limit,
      search,
      status,
      departmentId,
      doctorId,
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
    const session = await requirePermission("visits.create");
    const hospitalId = session.hospitalId;

    const body = await req.json();
    const visit = await createVisit(hospitalId, {
      ...body,
      hospitalId,
    });

    await logAuditEvent(hospitalId, {
      userId: session.sub,
      action: "VISIT_CREATED",
      entity: "Visit",
      entityId: visit.id,
      description: `Created clinical encounter for patient: ${visit.patient.fullName}`,
      ipAddress: req.headers.get("x-forwarded-for") || req.headers.get("x-real-ip"),
      userAgent: req.headers.get("user-agent"),
    });

    return successResponse(visit, "Visit created successfully", undefined, 201);
  } catch (error) {
    return errorResponse(error);
  }
}
