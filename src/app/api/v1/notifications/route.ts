import { NextRequest } from "next/server";
import { requireAuth, requirePermission } from "@/server/auth/guards";
import {
  getNotifications,
  getUnreadNotificationCount,
  createNotification,
  markAllNotificationsAsRead,
} from "@/server/data-access/notifications";
import { successResponse, errorResponse } from "@/lib/api-response";
import { NotificationType } from "@prisma/client";

export async function GET(req: NextRequest) {
  try {
    const session = await requireAuth();
    const hospitalId = session.hospitalId;

    const { searchParams } = new URL(req.url);
    const unreadOnly = searchParams.get("unreadOnly") === "true";
    const typeParam = searchParams.get("type") as NotificationType | undefined;
    const limit = parseInt(searchParams.get("limit") || "50", 10);

    const userContext = {
      userId: session.sub,
      role: session.role,
      permissions: session.permissions,
    };

    const [notifications, unreadCount] = await Promise.all([
      getNotifications(hospitalId, userContext, {
        unreadOnly,
        type: typeParam,
        limit,
      }),
      getUnreadNotificationCount(hospitalId, userContext),
    ]);

    return successResponse({
      notifications,
      unreadCount,
    });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function POST(req: NextRequest) {
  try {
    // Only hospital admins and managers may create system notifications
    const session = await requirePermission("hospital.manage");
    const hospitalId = session.hospitalId;
    const body = await req.json();

    const notification = await createNotification(hospitalId, {
      userId: body.userId || null,
      targetRole: body.targetRole || null,
      departmentId: body.departmentId || null,
      requiredPermission: body.requiredPermission || null,
      title: body.title,
      message: body.message,
      type: body.type,
      link: body.link || null,
    });

    return successResponse(notification, "Notification created successfully");
  } catch (error) {
    return errorResponse(error);
  }
}

export async function PUT(_req: NextRequest) {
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
