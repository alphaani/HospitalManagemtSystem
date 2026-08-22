import { NextRequest } from "next/server";
import { requirePermission } from "@/server/auth/guards";
import { getLabDashboardStats } from "@/server/data-access/laboratory";
import { successResponse, errorResponse } from "@/lib/api-response";

export async function GET(_req: NextRequest) {
  try {
    const session = await requirePermission("laboratory.view");
    const hospitalId = session.hospitalId;

    const stats = await getLabDashboardStats(hospitalId);

    return successResponse(stats);
  } catch (error) {
    return errorResponse(error);
  }
}
