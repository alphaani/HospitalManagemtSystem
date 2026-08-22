import { NextRequest } from "next/server";
import { requirePermission } from "@/server/auth/guards";
import { getPatientById, updatePatient, deletePatient } from "@/server/data-access/patients";
import { logAuditEvent } from "@/server/data-access/audit-logs";
import { successResponse, errorResponse } from "@/lib/api-response";

interface RouteParams {
  params: Promise<{ id: string }>;
}

export async function GET(req: NextRequest, { params }: RouteParams) {
  try {
    const { id } = await params;
    const session = await requirePermission("patients.view");
    const hospitalId = session.hospitalId;

    const patient = await getPatientById(hospitalId, id);

    // Audit log profile viewing
    await logAuditEvent(hospitalId, {
      userId: session.sub,
      action: "PATIENT_VIEWED",
      entity: "Patient",
      entityId: patient.id,
      description: `Viewed patient profile: ${patient.fullName} (${patient.patientId})`,
      ipAddress: req.headers.get("x-forwarded-for") || req.headers.get("x-real-ip"),
      userAgent: req.headers.get("user-agent"),
    });

    // Check if user is purely financial staff (Accountant/Cashier)
    // Financial staff only access financial summary info, not raw medical notes
    const isFinancialStaff = session.role === "ACCOUNTANT" || session.role === "CASHIER";

    if (isFinancialStaff) {
      const sanitized = {
        ...patient,
        medicalHistory: "[RESTRICTED - CLINICAL ACCESS ONLY]",
        visits: patient.visits.map((v) => ({
          id: v.id,
          visitDate: v.visitDate,
          status: v.status,
          department: v.department,
          doctor: v.doctor,
          complaint: "[RESTRICTED]",
          symptoms: "[RESTRICTED]",
          diagnosis: "[RESTRICTED]",
          treatment: "[RESTRICTED]",
          notes: "[RESTRICTED]",
        })),
      };
      return successResponse(sanitized);
    }

    return successResponse(patient);
  } catch (error) {
    return errorResponse(error);
  }
}

export async function PUT(req: NextRequest, { params }: RouteParams) {
  try {
    const { id } = await params;
    const session = await requirePermission("patients.update");
    const hospitalId = session.hospitalId;

    const body = await req.json();
    const updated = await updatePatient(hospitalId, id, body);

    await logAuditEvent(hospitalId, {
      userId: session.sub,
      action: "PATIENT_UPDATED",
      entity: "Patient",
      entityId: id,
      description: `Updated patient details: ${updated.fullName} (${updated.patientId})`,
      ipAddress: req.headers.get("x-forwarded-for") || req.headers.get("x-real-ip"),
      userAgent: req.headers.get("user-agent"),
    });

    return successResponse(updated, "Patient details updated successfully");
  } catch (error) {
    return errorResponse(error);
  }
}

export async function DELETE(req: NextRequest, { params }: RouteParams) {
  try {
    const { id } = await params;
    const session = await requirePermission("patients.delete");
    const hospitalId = session.hospitalId;

    await deletePatient(hospitalId, id);

    await logAuditEvent(hospitalId, {
      userId: session.sub,
      action: "PATIENT_DELETED",
      entity: "Patient",
      entityId: id,
      description: `Deleted patient record ID ${id}`,
      ipAddress: req.headers.get("x-forwarded-for") || req.headers.get("x-real-ip"),
      userAgent: req.headers.get("user-agent"),
    });

    return successResponse(null, "Patient record removed successfully");
  } catch (error) {
    return errorResponse(error);
  }
}
