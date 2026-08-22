import { NextRequest } from "next/server";
import { requirePermission } from "@/server/auth/guards";
import { getLabRequests } from "@/server/data-access/consultations";
import { paginatedResponse, errorResponse } from "@/lib/api-response";

// GET /api/v1/lab-requests — Phase 7 Lab Technician queue endpoint
export async function GET(req: NextRequest) {
  try {
    const session = await requirePermission("orders.lab");
    const { searchParams } = new URL(req.url);
    const page = parseInt(searchParams.get("page") || "1", 10);
    const limit = parseInt(searchParams.get("limit") || "50", 10);
    const status = searchParams.get("status") || undefined;
    const patientId = searchParams.get("patientId") || undefined;

    const result = await getLabRequests(session.hospitalId, { page, limit, status, patientId });
    return paginatedResponse(result.data, result.pagination.total, result.pagination.page, result.pagination.limit);
  } catch (error) {
    return errorResponse(error);
  }
}
