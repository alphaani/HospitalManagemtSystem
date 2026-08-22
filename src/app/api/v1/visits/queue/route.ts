import { NextRequest } from "next/server";
import { requirePermission } from "@/server/auth/guards";
import { getDepartmentQueue } from "@/server/data-access/visits";
import { successResponse, errorResponse } from "@/lib/api-response";

export async function GET(req: NextRequest) {
  try {
    const session = await requirePermission("visits.view");
    const hospitalId = session.hospitalId;

    const { searchParams } = new URL(req.url);
    const departmentId = searchParams.get("departmentId") || undefined;
    const status = searchParams.get("status") || undefined;

    const queue = await getDepartmentQueue(hospitalId, departmentId, status);

    return successResponse(queue, `Retrieved ${queue.length} queue item(s)`);
  } catch (error) {
    return errorResponse(error);
  }
}
