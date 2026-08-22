import { NextRequest } from "next/server";
import { requirePermission } from "@/server/auth/guards";
import { getStaffById, updateStaff } from "@/server/data-access/staff";
import { logAuditEvent } from "@/server/data-access/audit-logs";
import { successResponse, errorResponse } from "@/lib/api-response";
import { UpdateStaffSchema } from "@/lib/validations";

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const session = await requirePermission("staff.view");
    const staff = await getStaffById(session.hospitalId, id);

    return successResponse(staff);
  } catch (error) {
    return errorResponse(error);
  }
}

export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const session = await requirePermission("staff.manage");
    const hospitalId = session.hospitalId;

    const body = await req.json();
    const validated = UpdateStaffSchema.parse(body);

    const updated = await updateStaff(hospitalId, id, validated);

    await logAuditEvent(hospitalId, {
      userId: session.sub,
      action: "STAFF_UPDATED",
      entity: "Staff",
      entityId: id,
      description: `Updated staff profile: ${updated.fullName} (Role: ${updated.professionalRole}, Status: ${updated.status})`,
      ipAddress: req.headers.get("x-forwarded-for") || req.headers.get("x-real-ip"),
      userAgent: req.headers.get("user-agent"),
    });

    return successResponse(updated, "Staff profile updated successfully");
  } catch (error) {
    return errorResponse(error);
  }
}
