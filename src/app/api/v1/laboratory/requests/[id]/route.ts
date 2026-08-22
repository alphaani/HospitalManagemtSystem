import { NextRequest } from "next/server";
import { requirePermission } from "@/server/auth/guards";
import { getLabRequestById } from "@/server/data-access/laboratory";
import { successResponse, errorResponse } from "@/lib/api-response";

interface RouteParams {
  params: Promise<{ id: string }>;
}

export async function GET(req: NextRequest, { params }: RouteParams) {
  try {
    const { id } = await params;
    const session = await requirePermission("laboratory.view");
    const hospitalId = session.hospitalId;

    const request = await getLabRequestById(hospitalId, id);

    return successResponse(request);
  } catch (error) {
    return errorResponse(error);
  }
}
