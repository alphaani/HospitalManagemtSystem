import { NextRequest } from "next/server";
import { requirePermission } from "@/server/auth/guards";
import { getConsultationById } from "@/server/data-access/consultations";
import { successResponse, errorResponse } from "@/lib/api-response";

interface RouteParams { params: Promise<{ id: string }> }

export async function GET(req: NextRequest, { params }: RouteParams) {
  try {
    const { id } = await params;
    const session = await requirePermission("consultation.view");
    const consultation = await getConsultationById(session.hospitalId, id);
    return successResponse(consultation);
  } catch (error) {
    return errorResponse(error);
  }
}
