import { NextRequest } from "next/server";
import { requirePermission } from "@/server/auth/guards";
import { generateNextPatientId } from "@/server/data-access/patients";
import { successResponse, errorResponse } from "@/lib/api-response";

export async function GET(_req: NextRequest) {
  try {
    const session = await requirePermission("patients.create");
    const hospitalId = session.hospitalId;

    const nextId = await generateNextPatientId(hospitalId);

    return successResponse({ patientId: nextId });
  } catch (error) {
    return errorResponse(error);
  }
}
