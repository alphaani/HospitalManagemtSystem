import { NextRequest } from "next/server";
import { requirePermission } from "@/server/auth/guards";
import { createPrescription } from "@/server/data-access/consultations";
import { logAuditEvent } from "@/server/data-access/audit-logs";
import { successResponse, errorResponse } from "@/lib/api-response";
import { prisma } from "@/lib/db";

interface RouteParams { params: Promise<{ id: string }> }

export async function POST(req: NextRequest, { params }: RouteParams) {
  try {
    const { id } = await params;
    const session = await requirePermission("prescriptions.create");
    const hospitalId = session.hospitalId;

    const staffRecord = await prisma.staff.findFirst({
      where: { userId: session.sub, hospitalId },
      select: { id: true },
    });

    if (!staffRecord) return errorResponse(new Error("No staff profile found for this user account"));

    const body = await req.json();
    const prescription = await createPrescription(hospitalId, id, staffRecord.id, body);

    await logAuditEvent(hospitalId, {
      userId: session.sub,
      action: "PRESCRIPTION_CREATED",
      entity: "Prescription",
      entityId: prescription.id,
      description: `Dr. ${session.name} issued prescription with ${prescription.items.length} medication(s) for consultation ${id}`,
      ipAddress: req.headers.get("x-forwarded-for") || req.headers.get("x-real-ip"),
      userAgent: req.headers.get("user-agent"),
    });

    return successResponse(prescription, `Prescription with ${prescription.items.length} medication(s) issued`, undefined, 201);
  } catch (error) {
    return errorResponse(error);
  }
}
