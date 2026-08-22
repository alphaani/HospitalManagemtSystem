import { NextRequest } from "next/server";
import { requirePermission } from "@/server/auth/guards";
import { checkDuplicatePatients } from "@/server/data-access/patients";
import { successResponse, errorResponse } from "@/lib/api-response";

export async function POST(req: NextRequest) {
  try {
    const session = await requirePermission("patients.view");
    const hospitalId = session.hospitalId;

    const body = await req.json();
    const { phone, fullName, dateOfBirth } = body;

    const duplicates = await checkDuplicatePatients(hospitalId, {
      phone,
      fullName,
      dateOfBirth,
    });

    return successResponse(
      duplicates,
      `Found ${duplicates.length} possible duplicate patient match(es)`
    );
  } catch (error) {
    return errorResponse(error);
  }
}
