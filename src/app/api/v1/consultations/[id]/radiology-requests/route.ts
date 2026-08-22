import { NextRequest } from "next/server";
import { requirePermission } from "@/server/auth/guards";
import { requestRadiology } from "@/server/data-access/consultations";
import { logAuditEvent } from "@/server/data-access/audit-logs";
import { successResponse, errorResponse } from "@/lib/api-response";
import { prisma } from "@/lib/db";

interface RouteParams { params: Promise<{ id: string }> }

export async function POST(req: NextRequest, { params }: RouteParams) {
  try {
    const { id } = await params;
    const session = await requirePermission("orders.radiology");
    const hospitalId = session.hospitalId;

    const staffRecord = await prisma.staff.findFirst({
      where: { userId: session.sub, hospitalId },
      select: { id: true },
    });

    if (!staffRecord) return errorResponse(new Error("No staff profile found for this user account"));

    const body = await req.json();
    const result = await requestRadiology(hospitalId, id, staffRecord.id, body);

    await logAuditEvent(hospitalId, {
      userId: session.sub,
      action: "RADIOLOGY_REQUESTS_SUBMITTED",
      entity: "RadiologyRequest",
      entityId: id,
      description: `Dr. ${session.name} submitted ${result.count} radiology request(s) for consultation ${id}`,
      ipAddress: req.headers.get("x-forwarded-for") || req.headers.get("x-real-ip"),
      userAgent: req.headers.get("user-agent"),
    });

    return successResponse(result, `${result.count} radiology request(s) submitted`, undefined, 201);
  } catch (error) {
    return errorResponse(error);
  }
}
