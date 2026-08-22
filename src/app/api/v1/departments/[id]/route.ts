import { NextRequest } from "next/server";
import { requirePermission } from "@/server/auth/guards";
import {
  getDepartmentById,
  updateDepartment,
  deleteDepartment,
} from "@/server/data-access/departments";
import { logAuditEvent } from "@/server/data-access/audit-logs";
import { successResponse, errorResponse } from "@/lib/api-response";
import { UpdateDepartmentSchema } from "@/lib/validations";

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const session = await requirePermission("departments.view");
    const department = await getDepartmentById(session.hospitalId, id);

    return successResponse(department);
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
    const session = await requirePermission("departments.manage");
    const hospitalId = session.hospitalId;

    const body = await req.json();
    const validated = UpdateDepartmentSchema.parse(body);

    const updated = await updateDepartment(hospitalId, id, validated);

    await logAuditEvent(hospitalId, {
      userId: session.sub,
      action: "DEPARTMENT_UPDATED",
      entity: "Department",
      entityId: id,
      description: `Updated department: ${updated.name} (Status: ${updated.status})`,
      ipAddress: req.headers.get("x-forwarded-for") || req.headers.get("x-real-ip"),
      userAgent: req.headers.get("user-agent"),
    });

    return successResponse(updated, "Department updated successfully");
  } catch (error) {
    return errorResponse(error);
  }
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const session = await requirePermission("departments.manage");
    const hospitalId = session.hospitalId;

    const deleted = await deleteDepartment(hospitalId, id);

    await logAuditEvent(hospitalId, {
      userId: session.sub,
      action: "DEPARTMENT_DELETED",
      entity: "Department",
      entityId: id,
      description: `Deleted department: ${deleted.name}`,
      ipAddress: req.headers.get("x-forwarded-for") || req.headers.get("x-real-ip"),
      userAgent: req.headers.get("user-agent"),
    });

    return successResponse(deleted, "Department deleted successfully");
  } catch (error) {
    return errorResponse(error);
  }
}
