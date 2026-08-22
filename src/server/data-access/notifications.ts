import { prisma } from "@/lib/db";
import { validateTenantOwnership } from "./tenant-validator";
import { NotFoundError } from "@/lib/errors";
import { NotificationType, SystemRole, Prisma } from "@prisma/client";

export interface CreateNotificationInput {
  userId?: string | null;
  targetRole?: SystemRole | null;
  departmentId?: string | null;
  requiredPermission?: string | null;
  title: string;
  message: string;
  type?: NotificationType;
  link?: string | null;
}

export interface UserNotificationContext {
  userId?: string;
  role?: SystemRole | string;
  departmentId?: string | null;
  permissions?: string[];
}

export async function createNotification(
  hospitalId: string,
  input: CreateNotificationInput
) {
  return prisma.notification.create({
    data: {
      hospitalId,
      userId: input.userId || null,
      targetRole: input.targetRole || null,
      departmentId: input.departmentId || null,
      requiredPermission: input.requiredPermission || null,
      title: input.title,
      message: input.message,
      type: input.type || NotificationType.INFO,
      link: input.link || null,
      read: false,
    },
  });
}

export async function getNotifications(
  hospitalId: string,
  userContext?: UserNotificationContext,
  options: { unreadOnly?: boolean; limit?: number; type?: NotificationType } = {}
) {
  const { unreadOnly = false, limit = 50, type } = options;

  const recipientCondition: Prisma.NotificationWhereInput[] = [];

  if (userContext) {
    if (userContext.userId) recipientCondition.push({ userId: userContext.userId });
    if (userContext.role) recipientCondition.push({ targetRole: userContext.role as SystemRole });
    if (userContext.departmentId) recipientCondition.push({ departmentId: userContext.departmentId });
    if (userContext.permissions && userContext.permissions.length > 0) {
      recipientCondition.push({ requiredPermission: { in: userContext.permissions } });
    }
    recipientCondition.push({
      userId: null,
      targetRole: null,
      departmentId: null,
      requiredPermission: null,
    });
  }

  const where: Prisma.NotificationWhereInput = {
    hospitalId,
    ...(type ? { type } : {}),
    ...(unreadOnly ? { read: false } : {}),
    ...(recipientCondition.length > 0 ? { OR: recipientCondition } : {}),
  };

  return prisma.notification.findMany({
    where,
    orderBy: { createdAt: "desc" },
    take: limit,
    include: {
      department: { select: { id: true, name: true } },
    },
  });
}

export async function getUnreadNotificationCount(
  hospitalId: string,
  userContext?: UserNotificationContext
): Promise<number> {
  const recipientCondition: Prisma.NotificationWhereInput[] = [];

  if (userContext) {
    if (userContext.userId) recipientCondition.push({ userId: userContext.userId });
    if (userContext.role) recipientCondition.push({ targetRole: userContext.role as SystemRole });
    if (userContext.departmentId) recipientCondition.push({ departmentId: userContext.departmentId });
    if (userContext.permissions && userContext.permissions.length > 0) {
      recipientCondition.push({ requiredPermission: { in: userContext.permissions } });
    }
    recipientCondition.push({
      userId: null,
      targetRole: null,
      departmentId: null,
      requiredPermission: null,
    });
  }

  return prisma.notification.count({
    where: {
      hospitalId,
      read: false,
      ...(recipientCondition.length > 0 ? { OR: recipientCondition } : {}),
    },
  });
}

export async function markNotificationAsRead(hospitalId: string, notificationId: string) {
  const notification = await prisma.notification.findUnique({
    where: { id: notificationId },
  });

  if (!notification) {
    throw new NotFoundError("Notification");
  }

  validateTenantOwnership(notification, hospitalId, "Notification");

  return prisma.notification.update({
    where: { id: notificationId },
    data: {
      read: true,
      readAt: new Date(),
    },
  });
}

export async function markAllNotificationsAsRead(
  hospitalId: string,
  userContext?: UserNotificationContext
) {
  const recipientCondition: Prisma.NotificationWhereInput[] = [];

  if (userContext) {
    if (userContext.userId) recipientCondition.push({ userId: userContext.userId });
    if (userContext.role) recipientCondition.push({ targetRole: userContext.role as SystemRole });
    if (userContext.departmentId) recipientCondition.push({ departmentId: userContext.departmentId });
    if (userContext.permissions && userContext.permissions.length > 0) {
      recipientCondition.push({ requiredPermission: { in: userContext.permissions } });
    }
    recipientCondition.push({
      userId: null,
      targetRole: null,
      departmentId: null,
      requiredPermission: null,
    });
  }

  return prisma.notification.updateMany({
    where: {
      hospitalId,
      read: false,
      ...(recipientCondition.length > 0 ? { OR: recipientCondition } : {}),
    },
    data: {
      read: true,
      readAt: new Date(),
    },
  });
}
