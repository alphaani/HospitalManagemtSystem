import { NextRequest } from "next/server";
import { requireAuth } from "@/server/auth/guards";
import { markAllNotificationsAsRead } from "@/server/data-access/notifications";
import { successResponse, errorResponse } from "@/lib/api-response";

export async function POST(_req: NextRequest) {
  try {
    const session = await requireAuth();
    const hospitalId = session.hospitalId;

    const userContext = {
      userId: session.sub,
      role: session.role,
      permissions: session.permissions,
    };

    await markAllNotificationsAsRead(hospitalId, userContext);

    return successResponse(null, "All notifications marked as read");
  } catch (error) {
    return errorResponse(error);
  }
}
