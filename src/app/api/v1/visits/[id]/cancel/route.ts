import { NextRequest } from "next/server";
import { requirePermission } from "@/server/auth/guards";
import { cancelVisit } from "@/server/data-access/visits";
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

    let body = {};
    try {
      body = await req.json();
    } catch {
      // Body is optional
    }

    const { notes } = body as { notes?: string };

    const updated = await cancelVisit(hospitalId, id, notes);

    await logAuditEvent(hospitalId, {
      userId: session.sub,
      action: "VISIT_CANCELLED",
      entity: "Visit",
      entityId: id,
      description: `Cancelled visit for ${updated.patient.fullName}. Reason: ${notes || "No reason given"}`,
      ipAddress: req.headers.get("x-forwarded-for") || req.headers.get("x-real-ip"),
      userAgent: req.headers.get("user-agent"),
    });

    return successResponse(updated, `Visit cancelled for ${updated.patient.fullName}`);
  } catch (error) {
    return errorResponse(error);
  }
}
