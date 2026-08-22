import { NextRequest } from "next/server";
import { requirePermission } from "@/server/auth/guards";
import { resetStaffPassword } from "@/server/data-access/staff";
import { logAuditEvent } from "@/server/data-access/audit-logs";
import { successResponse, errorResponse } from "@/lib/api-response";
import { ResetStaffPasswordSchema } from "@/lib/validations";

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const session = await requirePermission("staff.manage");
    const hospitalId = session.hospitalId;

    const body = await req.json();
    const validated = ResetStaffPasswordSchema.parse(body);

    const result = await resetStaffPassword(hospitalId, id, validated.newPassword);

    await logAuditEvent(hospitalId, {
      userId: session.sub,
      action: "STAFF_PASSWORD_RESET",
      entity: "Staff",
      entityId: id,
      description: `Administrator ${session.name} reset account access credentials for staff member ${id}`,
      ipAddress: req.headers.get("x-forwarded-for") || req.headers.get("x-real-ip"),
      userAgent: req.headers.get("user-agent"),
    });

    return successResponse(result, "Account credentials updated successfully");
  } catch (error) {
    return errorResponse(error);
  }
}
