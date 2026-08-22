import { NextRequest } from "next/server";
import { requirePermission } from "@/server/auth/guards";
import { getStaffByHospital, createStaff } from "@/server/data-access/staff";
import { logAuditEvent } from "@/server/data-access/audit-logs";
import { successResponse, paginatedResponse, errorResponse } from "@/lib/api-response";

export async function GET(req: NextRequest) {
  try {
    const session = await requirePermission("staff.view");
    const hospitalId = session.hospitalId;

    const { searchParams } = new URL(req.url);
    const page = parseInt(searchParams.get("page") || "1", 10);
    const limit = parseInt(searchParams.get("limit") || "50", 10);
    const search = searchParams.get("search") || "";
    const departmentId = searchParams.get("departmentId") || undefined;
    const role = searchParams.get("role") || undefined;
    const status = searchParams.get("status") || undefined;

    const result = await getStaffByHospital(hospitalId, {
      page,
      limit,
      search,
      departmentId,
      role,
      status,
    });

    return paginatedResponse(
      result.data,
      result.pagination.total,
      result.pagination.page,
      result.pagination.limit
    );
  } catch (error) {
    return errorResponse(error);
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await requirePermission("staff.manage");
    const hospitalId = session.hospitalId;

    const body = await req.json();
    const staff = await createStaff(hospitalId, {
      ...body,
      hospitalId,
    });

    await logAuditEvent(hospitalId, {
      userId: session.sub,
      action: "STAFF_CREATED",
      entity: "Staff",
      entityId: staff.id,
      description: `Created staff profile: ${staff.fullName} (${staff.professionalRole})`,
      ipAddress: req.headers.get("x-forwarded-for") || req.headers.get("x-real-ip"),
      userAgent: req.headers.get("user-agent"),
    });

    return successResponse(staff, "Staff member created successfully", undefined, 201);
  } catch (error) {
    return errorResponse(error);
  }
}
