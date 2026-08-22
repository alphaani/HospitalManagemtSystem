import { NextRequest } from "next/server";
import { requirePermission } from "@/server/auth/guards";
import { getHospitalById, updateHospital } from "@/server/data-access/hospitals";
import { logAuditEvent } from "@/server/data-access/audit-logs";
import { successResponse, errorResponse } from "@/lib/api-response";
import { UpdateHospitalSchema } from "@/lib/validations";

export async function GET() {
  try {
    const session = await requirePermission("hospital.view");
    const hospital = await getHospitalById(session.hospitalId);

    return successResponse(hospital);
  } catch (error) {
    return errorResponse(error);
  }
}

export async function PUT(req: NextRequest) {
  try {
    const session = await requirePermission("hospital.manage");
    const hospitalId = session.hospitalId;

    const body = await req.json();
    const validated = UpdateHospitalSchema.parse(body);

    const updated = await updateHospital(hospitalId, validated);

    await logAuditEvent(hospitalId, {
      userId: session.sub,
      action: "HOSPITAL_UPDATED",
      entity: "Hospital",
      entityId: hospitalId,
      description: `Hospital administrator updated profile and configuration for ${updated.name}`,
      ipAddress: req.headers.get("x-forwarded-for") || req.headers.get("x-real-ip"),
      userAgent: req.headers.get("user-agent"),
    });

    return successResponse(updated, "Hospital profile updated successfully");
  } catch (error) {
    return errorResponse(error);
  }
}
