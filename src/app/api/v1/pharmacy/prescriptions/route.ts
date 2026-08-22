import { NextRequest } from "next/server";
import { requirePermission } from "@/server/auth/guards";
import { getPrescriptionsQueue } from "@/server/data-access/pharmacy";
import { paginatedResponse, errorResponse } from "@/lib/api-response";

export async function GET(req: NextRequest) {
  try {
    const session = await requirePermission("prescriptions.view");
    const hospitalId = session.hospitalId;

    const { searchParams } = new URL(req.url);
    const page = parseInt(searchParams.get("page") || "1", 10);
    const limit = parseInt(searchParams.get("limit") || "50", 10);
    const search = searchParams.get("search") || "";
    const status = searchParams.get("status") || undefined;
    const patientId = searchParams.get("patientId") || undefined;

    const result = await getPrescriptionsQueue(hospitalId, {
      page,
      limit,
      search,
      status,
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
