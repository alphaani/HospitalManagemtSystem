import { NextRequest } from "next/server";
import { requirePermission } from "@/server/auth/guards";
import { getAuditLogsByHospital } from "@/server/data-access/audit-logs";
import { paginatedResponse, errorResponse } from "@/lib/api-response";

export async function GET(req: NextRequest) {
  try {
    const session = await requirePermission("audit.view");
    const hospitalId = session.hospitalId;

    const { searchParams } = new URL(req.url);
    const page = parseInt(searchParams.get("page") || "1", 10);
    const limit = parseInt(searchParams.get("limit") || "50", 10);
    const search = searchParams.get("search") || "";
    const entity = searchParams.get("entity") || undefined;
    const action = searchParams.get("action") || undefined;

    const result = await getAuditLogsByHospital(hospitalId, {
      page,
      limit,
      search,
      entity,
      action,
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
