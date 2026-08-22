import { NextRequest } from "next/server";
import { requirePermission } from "@/server/auth/guards";
import { getVisitById, updateVisit } from "@/server/data-access/visits";
import { logAuditEvent } from "@/server/data-access/audit-logs";
import { successResponse, errorResponse } from "@/lib/api-response";

interface RouteParams {
  params: Promise<{ id: string }>;
}

export async function GET(req: NextRequest, { params }: RouteParams) {
  try {
    const { id } = await params;
    const session = await requirePermission("visits.view");
    const hospitalId = session.hospitalId;

    const visit = await getVisitById(hospitalId, id);

    return successResponse(visit);
  } catch (error) {
    return errorResponse(error);
  }
}

export async function PUT(req: NextRequest, { params }: RouteParams) {
  try {
    const { id } = await params;
    const session = await requirePermission("visits.update");
    const hospitalId = session.hospitalId;

    const body = await req.json();
    const updated = await updateVisit(hospitalId, id, body);

    await logAuditEvent(hospitalId, {
      userId: session.sub,
      action: "VISIT_UPDATED",
      entity: "Visit",
      entityId: id,
      description: `Updated clinical encounter ID ${id}`,
      ipAddress: req.headers.get("x-forwarded-for") || req.headers.get("x-real-ip"),
      userAgent: req.headers.get("user-agent"),
    });

    return successResponse(updated, "Visit record updated successfully");
  } catch (error) {
    return errorResponse(error);
  }
}
