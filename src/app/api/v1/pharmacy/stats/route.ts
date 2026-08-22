import { NextRequest } from "next/server";
import { requirePermission } from "@/server/auth/guards";
import { getPharmacyDashboardStats } from "@/server/data-access/pharmacy";
import { successResponse, errorResponse } from "@/lib/api-response";

export async function GET(_req: NextRequest) {
  try {
    const session = await requirePermission("prescriptions.view");
    const hospitalId = session.hospitalId;

    const stats = await getPharmacyDashboardStats(hospitalId);

    return successResponse(stats);
  } catch (error) {
    return errorResponse(error);
  }
}
