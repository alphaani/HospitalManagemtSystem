import { NextRequest } from "next/server";
import { requirePermission } from "@/server/auth/guards";
import { signOffConsultation } from "@/server/data-access/consultations";
import { logAuditEvent } from "@/server/data-access/audit-logs";
import { successResponse, errorResponse } from "@/lib/api-response";
import { prisma } from "@/lib/db";

interface RouteParams { params: Promise<{ id: string }> }

// POST /api/v1/consultations/[id]/complete
// Sign-off a consultation — permanently locks it and marks visit COMPLETED. Fully audited.
export async function POST(req: NextRequest, { params }: RouteParams) {
  try {
    const { id } = await params;
    const session = await requirePermission("consultation.sign");
    const hospitalId = session.hospitalId;

    const staffRecord = await prisma.staff.findFirst({
      where: { userId: session.sub, hospitalId },
      select: { id: true },
    });

    if (!staffRecord) {
      return errorResponse(new Error("No staff profile linked to this user account"));
    }

    const body = await req.json();
    const consultation = await signOffConsultation(hospitalId, id, staffRecord.id, body);

    await logAuditEvent(hospitalId, {
      userId: session.sub,
      action: "CONSULTATION_SIGNED_OFF",
      entity: "Consultation",
      entityId: id,
      description: `Dr. ${session.name} signed off consultation for patient: ${consultation.patient.fullName}. Diagnosis: ${consultation.diagnosis}`,
      ipAddress: req.headers.get("x-forwarded-for") || req.headers.get("x-real-ip"),
      userAgent: req.headers.get("user-agent"),
    });

    return successResponse(consultation, `Consultation signed off and permanently recorded for ${consultation.patient.fullName}`);
  } catch (error) {
    return errorResponse(error);
  }
}
