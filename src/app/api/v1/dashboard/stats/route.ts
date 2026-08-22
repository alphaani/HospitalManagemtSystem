import { NextRequest } from "next/server";
import { requireAuth } from "@/server/auth/guards";
import { getHospitalDashboardData } from "@/server/data-access/dashboard";
import { successResponse, errorResponse } from "@/lib/api-response";

export async function GET(_req: NextRequest) {
  try {
    const session = await requireAuth();
    const hospitalId = session.hospitalId;

    const data = await getHospitalDashboardData(hospitalId);

    return successResponse(data);
  } catch (error) {
    return errorResponse(error);
  }
}
