import { NextRequest } from "next/server";
import { requirePermission } from "@/server/auth/guards";
import { referVisit } from "@/server/data-access/visits";
import { logAuditEvent } from "@/server/data-access/audit-logs";
import { successResponse, errorResponse } from "@/lib/api-response";

interface RouteParams {
  params: Promise<{ id: string }>;
}

export async function POST(req: NextRequest, { params }: RouteParams) {
  try {
    const { id } = await params;
    const session = await requirePermission("visits.update");
    const hospitalId = session.hospitalId;

    const body = await req.json();
    const { referredDepartmentId, referralNotes, doctorId } = body;

    const result = await referVisit(hospitalId, id, {
      referredDepartmentId,
      referralNotes,
      doctorId,
    });

    await logAuditEvent(hospitalId, {
      userId: session.sub,
      action: "VISIT_REFERRED",
      entity: "Visit",
      entityId: id,
      description: `Referred patient ${result.originalVisit.patient.fullName} to department ID ${referredDepartmentId}. Reason: ${referralNotes}`,
      ipAddress: req.headers.get("x-forwarded-for") || req.headers.get("x-real-ip"),
      userAgent: req.headers.get("user-agent"),
    });

    return successResponse(
      result,
      `Patient referred to ${result.referredVisit.department?.name || "new department"} (Ticket: ${result.referredVisit.queueNumber})`
    );
  } catch (error) {
    return errorResponse(error);
  }
}
