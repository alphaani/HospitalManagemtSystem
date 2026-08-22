import { NextRequest } from "next/server";
import { requireAuth } from "@/server/auth/guards";
import { markNotificationAsRead } from "@/server/data-access/notifications";
import { successResponse, errorResponse } from "@/lib/api-response";

interface RouteParams {
  params: Promise<{ id: string }>;
}

export async function PATCH(_req: NextRequest, { params }: RouteParams) {
  try {
    const { id } = await params;
    const session = await requireAuth();
    const hospitalId = session.hospitalId;

    const notification = await markNotificationAsRead(hospitalId, id);

    return successResponse(notification, "Notification marked as read");
  } catch (error) {
    return errorResponse(error);
  }
}
