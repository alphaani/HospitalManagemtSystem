import { NextRequest } from "next/server";
import { requirePermission } from "@/server/auth/guards";
import { dispensePrescription } from "@/server/data-access/pharmacy";
import { getOrCreateStaffIdForSession } from "@/server/data-access/staff-resolver";
import { logAuditEvent } from "@/server/data-access/audit-logs";
import { successResponse, errorResponse } from "@/lib/api-response";

interface RouteParams {
  params: Promise<{ id: string }>;
}

export async function POST(req: NextRequest, { params }: RouteParams) {
  try {
    const { id } = await params;
    const session = await requirePermission("pharmacy.dispense");
    const hospitalId = session.hospitalId;

    const staffId = await getOrCreateStaffIdForSession(session);

    const body = await req.json();
    const updated = await dispensePrescription(hospitalId, id, staffId, body);

    await logAuditEvent(hospitalId, {
      userId: session.sub,
      action: "PRESCRIPTION_DISPENSED",
      entity: "Prescription",
      entityId: id,
      description: `Pharmacist ${session.name} dispensed prescription for patient: ${updated.patient.fullName}. Status: ${updated.status}`,
      ipAddress: req.headers.get("x-forwarded-for") || req.headers.get("x-real-ip"),
      userAgent: req.headers.get("user-agent"),
    });

    return successResponse(
      updated,
      `Medication dispensed successfully (Status: ${updated.status})`
    );
  } catch (error) {
    return errorResponse(error);
  }
}
