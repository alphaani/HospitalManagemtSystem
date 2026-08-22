import { NextRequest } from "next/server";
import { requirePermission } from "@/server/auth/guards";
import { getLabRequestsQueue } from "@/server/data-access/laboratory";
import { paginatedResponse, errorResponse } from "@/lib/api-response";

export async function GET(req: NextRequest) {
  try {
    const session = await requirePermission("laboratory.view");
    const hospitalId = session.hospitalId;

    const { searchParams } = new URL(req.url);
    const page = parseInt(searchParams.get("page") || "1", 10);
    const limit = parseInt(searchParams.get("limit") || "50", 10);
    const search = searchParams.get("search") || "";
    const status = searchParams.get("status") || undefined;
    const priority = searchParams.get("priority") || undefined;
    const patientId = searchParams.get("patientId") || undefined;

    const result = await getLabRequestsQueue(hospitalId, {
      page,
      limit,
      search,
      status,
      priority,
      patientId,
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
