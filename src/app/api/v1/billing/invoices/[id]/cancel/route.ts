import { NextRequest } from "next/server";
import { requirePermission } from "@/server/auth/guards";
import { cancelInvoice } from "@/server/data-access/billing";
import { logAuditEvent } from "@/server/data-access/audit-logs";
import { successResponse, errorResponse } from "@/lib/api-response";
import { prisma } from "@/lib/db";

interface RouteParams {
  params: Promise<{ id: string }>;
}

export async function POST(req: NextRequest, { params }: RouteParams) {
  try {
    const { id } = await params;
    const session = await requirePermission("billing.update");
    const hospitalId = session.hospitalId;

    const staffRecord = await prisma.staff.findFirst({
      where: { userId: session.sub, hospitalId },
      select: { id: true },
    });

    if (!staffRecord) {
      return errorResponse(new Error("No staff profile associated with current account"));
    }

    const body = await req.json();
    const cancelled = await cancelInvoice(hospitalId, id, staffRecord.id, body);

    await logAuditEvent(hospitalId, {
      userId: session.sub,
      action: "INVOICE_CANCELLED",
      entity: "Invoice",
      entityId: id,
      description: `Cancelled invoice ${cancelled.invoiceNumber} for patient ${cancelled.patient.fullName}`,
      ipAddress: req.headers.get("x-forwarded-for") || req.headers.get("x-real-ip"),
      userAgent: req.headers.get("user-agent"),
    });

    return successResponse(cancelled, `Invoice ${cancelled.invoiceNumber} cancelled successfully`);
  } catch (error) {
    return errorResponse(error);
  }
}
