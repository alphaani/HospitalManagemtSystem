import { NextRequest } from "next/server";
import { requirePermission } from "@/server/auth/guards";
import { getPatientBillingSummary } from "@/server/data-access/billing";
import { successResponse, errorResponse } from "@/lib/api-response";

interface RouteParams {
  params: Promise<{ id: string }>;
}

export async function GET(req: NextRequest, { params }: RouteParams) {
  try {
    const { id } = await params;
    const session = await requirePermission("patients.view");
    const hospitalId = session.hospitalId;

    const summary = await getPatientBillingSummary(hospitalId, id);

    return successResponse(summary);
  } catch (error) {
    return errorResponse(error);
  }
}
