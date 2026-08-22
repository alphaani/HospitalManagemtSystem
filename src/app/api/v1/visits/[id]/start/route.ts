import { NextRequest } from "next/server";
import { requirePermission } from "@/server/auth/guards";
import { startVisit } from "@/server/data-access/visits";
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

    const { doctorId } = body as { doctorId?: string };

    const updated = await startVisit(hospitalId, id, doctorId);

    await logAuditEvent(hospitalId, {
      userId: session.sub,
      action: "VISIT_STARTED",
      entity: "Visit",
      entityId: id,
      description: `Staff ${session.name} started encounter with ${updated.patient.fullName} (${updated.queueNumber})`,
      ipAddress: req.headers.get("x-forwarded-for") || req.headers.get("x-real-ip"),
      userAgent: req.headers.get("user-agent"),
    });

    return successResponse(updated, `Patient ${updated.patient.fullName} is now IN_PROGRESS`);
  } catch (error) {
    return errorResponse(error);
  }
}
