import { NextRequest } from "next/server";
import { requirePermission } from "@/server/auth/guards";
import { saveDraft } from "@/server/data-access/consultations";
import { successResponse, errorResponse } from "@/lib/api-response";
import { prisma } from "@/lib/db";

interface RouteParams { params: Promise<{ id: string }> }

// PATCH /api/v1/consultations/[id]/draft
// Safe autosave — intentionally NO audit log to prevent log flooding
export async function PATCH(req: NextRequest, { params }: RouteParams) {
  try {
    const { id } = await params;
    const session = await requirePermission("consultation.update");
    const hospitalId = session.hospitalId;

    const staffRecord = await prisma.staff.findFirst({
      where: { userId: session.sub, hospitalId },
      select: { id: true },
    });

    if (!staffRecord) {
      return errorResponse(new Error("No staff profile found for this user account"));
    }

    const body = await req.json();
    const updated = await saveDraft(hospitalId, id, staffRecord.id, body);

    return successResponse(updated, "Draft saved");
  } catch (error) {
    return errorResponse(error);
  }
}
