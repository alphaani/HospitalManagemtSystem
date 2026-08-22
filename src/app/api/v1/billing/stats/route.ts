import { NextRequest } from "next/server";
import { requirePermission } from "@/server/auth/guards";
import { getBillingDashboardStats } from "@/server/data-access/billing";
import { successResponse, errorResponse } from "@/lib/api-response";

export async function GET(_req: NextRequest) {
  try {
    const session = await requirePermission("billing.view");
    const hospitalId = session.hospitalId;

    const stats = await getBillingDashboardStats(hospitalId);

    return successResponse(stats);
  } catch (error) {
    return errorResponse(error);
  }
}
