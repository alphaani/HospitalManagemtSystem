import { NextRequest } from "next/server";
import { requirePermission } from "@/server/auth/guards";
import { getDepartmentsByHospital, createDepartment } from "@/server/data-access/departments";
import { logAuditEvent } from "@/server/data-access/audit-logs";
import { successResponse, paginatedResponse, errorResponse } from "@/lib/api-response";

export async function GET(req: NextRequest) {
  try {
    const session = await requirePermission("departments.view");
    const hospitalId = session.hospitalId;

    const { searchParams } = new URL(req.url);
    const page = parseInt(searchParams.get("page") || "1", 10);
    const limit = parseInt(searchParams.get("limit") || "50", 10);
    const search = searchParams.get("search") || "";

    const result = await getDepartmentsByHospital(hospitalId, {
      page,
      limit,
      search,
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
    const session = await requirePermission("departments.manage");
    const hospitalId = session.hospitalId;

    const body = await req.json();
    const dept = await createDepartment(hospitalId, {
      ...body,
      hospitalId,
    });

    await logAuditEvent(hospitalId, {
      userId: session.sub,
      action: "DEPARTMENT_UPDATED",
      entity: "Department",
      entityId: dept.id,
      description: `Created department: ${dept.name}`,
      ipAddress: req.headers.get("x-forwarded-for") || req.headers.get("x-real-ip"),
      userAgent: req.headers.get("user-agent"),
    });

    return successResponse(dept, "Department created successfully", undefined, 201);
  } catch (error) {
    return errorResponse(error);
  }
}
