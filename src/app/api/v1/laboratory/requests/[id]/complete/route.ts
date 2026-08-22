import { NextRequest } from "next/server";
import { requirePermission } from "@/server/auth/guards";
import { completeLabTest } from "@/server/data-access/laboratory";
import { getOrCreateStaffIdForSession } from "@/server/data-access/staff-resolver";
import { logAuditEvent } from "@/server/data-access/audit-logs";
import { successResponse, errorResponse } from "@/lib/api-response";

interface RouteParams {
  params: Promise<{ id: string }>;
}

export async function POST(req: NextRequest, { params }: RouteParams) {
  try {
    const { id } = await params;
    const session = await requirePermission("laboratory.update");
    const hospitalId = session.hospitalId;

    const staffId = await getOrCreateStaffIdForSession(session);

    const body = await req.json();
    const completed = await completeLabTest(hospitalId, id, staffId, body);

    await logAuditEvent(hospitalId, {
      userId: session.sub,
      action: "LAB_RESULT_COMPLETED",
      entity: "LabRequest",
      entityId: id,
      description: `Technician ${session.name} entered final laboratory results for: ${completed.testName} (${completed.patient.fullName}). Flag: ${completed.resultFlag}`,
      ipAddress: req.headers.get("x-forwarded-for") || req.headers.get("x-real-ip"),
      userAgent: req.headers.get("user-agent"),
    });

    return successResponse(
      completed,
      `Laboratory result recorded and transmitted to ordering physician`
    );
  } catch (error) {
    return errorResponse(error);
  }
}
