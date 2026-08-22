import { NextRequest } from "next/server";
import { requirePermission } from "@/server/auth/guards";
import { cancelLabRequest } from "@/server/data-access/laboratory";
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
    const cancelled = await cancelLabRequest(hospitalId, id, staffId, body);

    await logAuditEvent(hospitalId, {
      userId: session.sub,
      action: "LAB_REQUEST_CANCELLED",
      entity: "LabRequest",
      entityId: id,
      description: `Technician ${session.name} cancelled lab test: ${cancelled.testName} (${cancelled.patient.fullName})`,
      ipAddress: req.headers.get("x-forwarded-for") || req.headers.get("x-real-ip"),
      userAgent: req.headers.get("user-agent"),
    });

    return successResponse(cancelled, `Laboratory request cancelled`);
  } catch (error) {
    return errorResponse(error);
  }
}
