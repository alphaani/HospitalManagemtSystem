import { NextRequest } from "next/server";
import { requirePermission } from "@/server/auth/guards";
import { completeVisit } from "@/server/data-access/visits";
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
    const { diagnosis, treatment, prescription, notes } = body;

    const updated = await completeVisit(hospitalId, id, {
      diagnosis,
      treatment,
      prescription,
      notes,
    });

    await logAuditEvent(hospitalId, {
      userId: session.sub,
      action: "VISIT_COMPLETED",
      entity: "Visit",
      entityId: id,
      description: `Completed encounter with ${updated.patient.fullName}. Diagnosis: ${diagnosis}`,
      ipAddress: req.headers.get("x-forwarded-for") || req.headers.get("x-real-ip"),
      userAgent: req.headers.get("user-agent"),
    });

    return successResponse(updated, `Clinical encounter completed for ${updated.patient.fullName}`);
  } catch (error) {
    return errorResponse(error);
  }
}
