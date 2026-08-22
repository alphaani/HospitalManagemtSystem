import { NextRequest } from "next/server";
import { requirePermission } from "@/server/auth/guards";
import { getPatientCompletedLabResults } from "@/server/data-access/laboratory";
import { successResponse, errorResponse } from "@/lib/api-response";

interface RouteParams {
  params: Promise<{ id: string }>;
}

export async function GET(req: NextRequest, { params }: RouteParams) {
  try {
    const { id } = await params;
    const session = await requirePermission("patients.view");
    const hospitalId = session.hospitalId;

    const results = await getPatientCompletedLabResults(hospitalId, id);

    return successResponse(results);
  } catch (error) {
    return errorResponse(error);
  }
}
