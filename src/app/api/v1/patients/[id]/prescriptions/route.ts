import { NextRequest } from "next/server";
import { requirePermission } from "@/server/auth/guards";
import { getPatientPrescriptionHistory } from "@/server/data-access/pharmacy";
import { successResponse, errorResponse } from "@/lib/api-response";

interface RouteParams {
  params: Promise<{ id: string }>;
}

export async function GET(req: NextRequest, { params }: RouteParams) {
  try {
    const { id } = await params;
    const session = await requirePermission("patients.view");
    const hospitalId = session.hospitalId;

    const history = await getPatientPrescriptionHistory(hospitalId, id);

    return successResponse(history);
  } catch (error) {
    return errorResponse(error);
  }
}
