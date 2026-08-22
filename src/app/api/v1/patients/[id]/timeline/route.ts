import { NextRequest } from "next/server";
import { requirePermission } from "@/server/auth/guards";
import { getPatientTimeline } from "@/server/data-access/patients";
import { successResponse, errorResponse } from "@/lib/api-response";

interface RouteParams {
  params: Promise<{ id: string }>;
}

export async function GET(req: NextRequest, { params }: RouteParams) {
  try {
    const { id } = await params;
    const session = await requirePermission("patients.view");
    const hospitalId = session.hospitalId;

    const timeline = await getPatientTimeline(hospitalId, id);

    return successResponse(timeline, "Patient timeline retrieved successfully");
  } catch (error) {
    return errorResponse(error);
  }
}
